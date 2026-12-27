// HOME-SIMPLE-2420: what the home interface reads, and the view model it draws. Every read is an existing route (or the home
// interface's own /home/* routes); every control goes through the existing control paths (home-actions.ts). Nothing here knows
// a device protocol; the names the person sees are the names the installation gave the devices.
import { readLoad } from '../components/load-state-logic';
import { uiLocale } from '../i18n/locale';
import type { HomeModuleP3 } from './home-p3-logic'; // HOME-V3-P3-2432
import { get, put } from '../api/client';
import type * as HiWire from '../api/generated/wire-home-interface';
import { listCameras } from '../api/maps';
import { energyTotals, type TotalsArea, type TotalsPage } from '../api/electricity-totals';
import { saidOf, type VirtualMeter } from '../electricity/totals';
import { unitName } from '../electricity/unit-name';
import { notify, type Notification } from '../api/notifications';
import { httpAutomations, type Item as AutoItem } from '../api/automations';
import { canAnywhere } from '../api/session';
import { tr } from '../i18n/msg/home';
import { doorPhaseOf, lockKnown, type DoorPhase } from './home-logic';
import type { HBuilding } from './home-buildings';
import { homeZone, ymdIn } from './home-zone';

export type Interface = 'home' | 'full';
export type HomeModule = 'lights' | 'climate' | 'shades' | 'doors' | 'cameras' | 'energy' | 'alerts' | 'scenes' | 'security'
  | 'presence' | 'calendar' | 'notices' | 'tickets' | 'schedules' // HOME-V3-P2-2431: the family and building categories
  | HomeModuleP3 // HOME-V3-P3-2432
  | 'recordings' | 'log' | 'intercom'; // HOME-V3-FOLLOWUP-A-2431: their own categories (were under cameras / doors)

/* The policy, the overview and the preferences are the backend's response models (smplwise_vms/backend/smplwise/wire/home_interface.py,
 * generated into ../api/generated/wire-home-interface.ts; code review 07:F8 step 2): `WireOf` keeps every key of the generated row (a key the
 * server renames or drops is a compile error) and narrows on purpose what the server passes through as a document - the room keys and
 * categories of a policy, the values a device row reads from Home Assistant, the person's favourites and layout. */
type WireOf<W, N extends Partial<Record<keyof W, unknown>>> = Omit<W, keyof N> & N;

/** HOME-SIMPLE-2421: `choose` = the installation asks this person to choose at the first sign-in (the welcome screen saves it); `kiosk_exit`
 * 'none' = a wall panel never leaves its room; `wallpaper` = the room wallpaper the installation offers. HOME-V3-P1-2430: `guests` = the
 * home administrator marked this person for guest invitations (never a grant by itself); `room_wallpapers` = the administrator's wallpaper
 * per room for everyone ('g:<gallery>' | 'img'). */
export type InterfacePolicy = WireOf<HiWire.HomePolicy, { rooms: string[] | null; modules: HomeModule[] | null }>;

// ---------------------------------------------------------------- wire shapes (GET /home/overview)

type HaRow = { name: string; state: string | null; available: boolean; active: boolean };
type WireLight = WireOf<HiWire.HomeLight, HaRow & { brightness_pct: number | null; dimmable: boolean }> & Partial<Pick<HiWire.HomeSwitch, 'protected'>> & { load_type?: string | null };
type WireClimate = WireOf<HiWire.HomeClimate, HaRow & {
  climate_kind: string | null; hvac_mode: string | null; hvac_modes: string[] | null; hvac_action: string | null;
  current_temperature: number | null; target_temperature: number | null; min_temp: number | null; max_temp: number | null; target_temp_step: number | null;
  preset_mode: string | null; preset_modes: string[] | null; unit: string | null;
}>;
// SHADES-HOME-2590: the shade card's fields are optional here on purpose - a server before 2.59 sends none of them (the adapter's defaults)
type WireCover = WireOf<HiWire.HomeShade, HaRow & {
  position: number | null; moving: boolean; tilt?: number | null; kind?: HiWire.HomeShade['kind']; has_position?: boolean; has_tilt?: boolean;
  favourites?: HiWire.HomeShadeFavourite[];
}>;
type WireLock = WireOf<HiWire.HomeLock, HaRow & { locked: boolean }>;
type WireRoom = WireOf<HiWire.HomeRoom, {
  name: string; temperature: number | null; open_count: number;
  lights: WireLight[]; switches: WireLight[]; climate: WireClimate[]; shades: WireCover[]; locks: WireLock[];
}>;
export type Overview = WireOf<HiWire.HomeOverview, { rooms: WireRoom[]; modules: HomeModule[]; policy: InterfacePolicy }>;

type FavType = 'scene' | 'light' | 'switch' | 'climate' | 'shade' | 'cam' | 'door' | 'allLights' | 'energy' | 'security';
export interface Fav { t: FavType; id?: string; w?: 1 | 2 }
export interface HomeLayout {
  fav_rooms?: string[];
  hidden_rooms?: string[];
  start?: 'home' | 'last' | 'fixed';
  start_room?: string | null;
  scheme?: 'dark' | 'light' | 'auto';
  theme?: string | null;
  big_text?: boolean;
  /** HOME-FAVORITES-2500 (Q79): the suggestion after a leaving / night scene; on when absent */
  scene_suggest?: boolean;
  welcomed?: boolean;
  /** HOME-SIMPLE-2421: per room, 'g:<gallery name>' or 'img' (the person's own picture) */
  wallpapers?: Record<string, string>;
  /** HOME-R32-ANSWERS-2438 (owner Q-HOME-6): screen-entry motion; 'fade' (default) = a short fade, the rise only when a screen opens from
   * "עוד"; 'rise' = the rise on every screen change (the approved mockup) */
  motion?: 'fade' | 'rise';
  /** HOME-R32-ANSWERS-2438 (owner Q-HOME-2): the calendar week strip; 'next' (default) = seven days from today, 'week' = this week from
   * its first day (Sunday) */
  cal_week?: 'next' | 'week';
}
export type HomePrefs = WireOf<HiWire.HomePrefs, { favourites: Record<string, Fav[]>; layout: HomeLayout; seed: Record<string, Fav[]> }>;

// CR-FE-DEAD-CODE-2442 (O15 a): no caller yet - kept; built ahead by HOME-SIMPLE-2420 (home interface).
export const getInterface = () => get<InterfacePolicy>('home/interface');
export const switchInterface = (iface: Interface) => put<InterfacePolicy>('me/interface', { interface: iface });
export const getOverview = () => get<Overview>('home/overview');
export const getHomePrefs = () => get<HomePrefs>('home/prefs');
export const putHomePrefs = (body: { favourites?: Record<string, Fav[]>; layout?: HomeLayout }) => put<HomePrefs>('home/prefs', body);
/** SHADES-HOME-2590: replace one shade's favourite positions (up to 4; the server checks that the caller may move the shade, and audits). */
export const putShadeFavs = (id: string, favourites: HiWire.HomeShadeFavourite[]) =>
  put<HiWire.HomeShadeFavourites>(`home/shades/${encodeURIComponent(id)}/favourites`, { favourites });

// ---------------------------------------------------------------- the view model

export interface HLight { id: string; name: string; on: boolean; lvl: number; sw: boolean; can: boolean; ok: boolean; room: string }
export interface HLoad { id: string; name: string; on: boolean; type: 'boiler' | 'fridge' | 'socket' | 'pump' | 'other'; guard: boolean; can: boolean; ok: boolean; room: string }
export interface HZone {
  id: string; name: string; room: string; temp: number | null; target: number | null; mode: string; modes: string[];
  min: number; max: number; step: number; can: boolean; ok: boolean; unit: string; action: string | null;
}
/** SHADES-HOME-2590: `kind` = the drawing, `hasPos` = a position slider, `hasTilt` / `tilt` = the slat tilt slider, `favs` = the shade's
 * favourite positions (shared by everyone who sees it; PUT /home/shades/{id}/favourites). */
export interface HShade {
  id: string; name: string; pos: number | null; state: string | null; moving: boolean; can: boolean; ok: boolean; room: string;
  kind: 'roller' | 'window' | 'gate'; hasPos: boolean; hasTilt: boolean; tilt: number | null; favs: HiWire.HomeShadeFavourite[];
}
export interface HDoor { id: string; name: string; locked: boolean; /** HONEST-STATES-2540: the lock answers a state the screen knows (false = offline / unknown: neither open nor locked) */ known: boolean; /** FIX-HOME-MAPS-2570 (MH-03): jammed / locking / unlocking - never announced as open */ phase?: DoorPhase | null; can: boolean; ok: boolean; wiskey: boolean; room: string; kind: 'door' | 'gate'; /** HOME-SIMPLE-2421: why opening is not offered (null = it is) */ noOpen: string | null }
export interface HRoom {
  id: string; name: string; floor: string; temp: number | null; canBulk: boolean;
  lights: HLight[]; loads: HLoad[]; zones: HZone[]; shades: HShade[]; doors: HDoor[]; cams: string[];
  /** MULTI-BUILDING-HOME-2500: the room's building on a multi-building answer (null = in no building; absent = no building level) */
  bld?: string | null;
}
export interface HFloor { id: string; name: string; short: string }
export interface HCamera { id: string; name: string; ok: boolean; room: string | null }
export interface HScene { id: string; name: string; rooms: string[]; canRun: boolean; canEdit: boolean; sensitive: boolean; unknownEffects?: boolean; icon: string; does: string; lastRun?: string | null }
export interface HAlert { id: string; tone: 'warn' | 'info' | 'ok'; icon: string; text: string; when: string; open: boolean; canAck: boolean; link: string; door: Notification['door'] }
interface HEnergy { /** Today, as every page of electricity says it, and what stands beside it. */ total: number | null; below: string; /** The main meter does not report: `total` is what the units add up to, and is shown by this name only. */ virtual: VirtualMeter | null; today: (number | null)[]; usual: number[]; week: [string, number | null, number][]; byRoom: [string, number, string?][]; price: number | null }

export interface HomeData {
  floors: HFloor[];
  rooms: HRoom[];
  cameras: HCamera[];
  scenes: HScene[];
  alerts: HAlert[];
  /** LOAD-FAILED-2820: the last read of the alerts failed; `alerts` holds what came before it (none at the first read). */
  alertsFailed?: boolean;
  energy: HEnergy | null;
  canBulk: boolean;
  modules: Set<HomeModule>;
  policy: InterfacePolicy;
  weather: { t: number | null; text: string } | null;
  /** MULTI-BUILDING-HOME-2500 (owner Q64-Q67): the building level - empty while the switch is off or the rooms reach one building */
  buildings?: HBuilding[];
  areaB?: Record<string, string>;
  bAll?: boolean;
  bEntry?: string | null;
}

const GATE_WORDS = /שער|gate/i;

const loadType = (name: string, t: string | null | undefined): HLoad['type'] => {
  if (t === 'water_heater' || /דוד|boiler|heater/i.test(name)) return 'boiler';
  if (/מקרר|מקפיא|fridge|freezer/i.test(name)) return 'fridge';
  if (t === 'valve' || /משאבה|pump/i.test(name)) return 'pump';
  if (t === 'outlet' || /שקע|socket|plug|outlet/i.test(name)) return 'socket';
  return 'other';
};

function shortFloor(name: string): string {
  const s = name.replace(/^קומת\s+/, '').replace(/^קומה\s+/, '');
  return s.length > 10 ? s.slice(0, 10) : s;
}

export function adaptOverview(ov: Overview, cameras: HCamera[]): Pick<HomeData, 'floors' | 'rooms' | 'canBulk' | 'modules' | 'policy' | 'weather' | 'buildings' | 'areaB' | 'bAll' | 'bEntry'> {
  const rooms: HRoom[] = ov.rooms.map((r) => {
    const lights: HLight[] = r.lights.map((l) => ({
      id: l.entity_id, name: l.name, on: l.active, lvl: l.dimmable ? (l.brightness_pct ?? (l.active ? 100 : 80)) : 100, sw: !l.dimmable,
      can: l.can_control && l.available, ok: l.available, room: r.id,
    }));
    const loads: HLoad[] = r.switches.map((s) => ({
      id: s.entity_id, name: s.name, on: s.active, type: loadType(s.name, s.load_type), guard: !!s.protected, can: s.can_control && s.available, ok: s.available, room: r.id,
    }));
    const zones: HZone[] = r.climate.map((c) => ({
      id: c.entity_id, name: r.climate.length > 1 ? c.name : r.name, room: r.id, temp: c.current_temperature, target: c.target_temperature,
      mode: c.hvac_mode ?? 'off', modes: (c.hvac_modes ?? ['off', 'cool', 'heat', 'auto']).filter((m) => ['off', 'cool', 'heat', 'auto', 'heat_cool', 'dry', 'fan_only'].includes(m)),
      min: c.min_temp ?? 16, max: c.max_temp ?? 30, step: c.target_temp_step ?? 1, can: c.can_control && c.available, ok: c.available, unit: c.unit ?? '°C', action: c.hvac_action,
    }));
    const shades: HShade[] = r.shades.map((s) => ({ id: s.entity_id, name: s.name, pos: s.position ?? (s.state === 'open' ? 100 : s.state === 'closed' ? 0 : null), state: s.state, moving: s.moving, can: s.can_control && s.available, ok: s.available, room: r.id,
      // SHADES-HOME-2590: an older server sends none of these - a position slider only where a position is reported, no tilt, no favourites
      kind: s.kind ?? 'roller', hasPos: s.has_position ?? s.position != null, hasTilt: s.has_tilt ?? false, tilt: s.tilt ?? null, favs: s.favourites ?? [] }));
    const doors: HDoor[] = r.locks.map((d) => ({ id: d.entity_id, name: d.name, locked: lockKnown(d.state, d.available) && d.locked, known: lockKnown(d.state, d.available), phase: doorPhaseOf(d.state, d.available), can: d.can_control && d.available, ok: d.available, wiskey: d.wiskey_door, room: r.id, kind: GATE_WORDS.test(d.name) ? 'gate' : 'door', noOpen: d.unlock_reason && d.unlock_reason !== 'ok' ? d.unlock_reason : null }));
    return { id: r.id, name: r.name, floor: r.floor_id, temp: r.temperature, canBulk: r.can_bulk, lights, loads, zones, shades, doors, cams: cameras.filter((c) => c.room === r.id).map((c) => c.id),
      ...(ov.buildings ? { bld: r.building_id ?? null } : {}) };
  });
  const floors = ov.floors.map((f) => ({ id: f.id, name: f.name, short: shortFloor(f.name) }));
  // MULTI-BUILDING-HOME-2500: the building level, only when the server sent it (the switch on, two or more buildings reached)
  const buildings = (ov.buildings ?? []).map((b) => ({ id: b.id, name: b.name, shared: b.is_shared }));
  return { floors, rooms, canBulk: ov.can_bulk, modules: new Set(ov.modules), policy: ov.policy, weather: ov.weather ?? null,
    buildings, areaB: ov.area_buildings ?? {}, bAll: !!ov.building_all, bEntry: ov.entry_building ?? null };
}

export async function loadCameras(): Promise<HCamera[]> {
  if (!canAnywhere('video.live') && !canAnywhere('map.read')) return [];
  try {
    const r = await listCameras();
    return r.cameras.map((c) => {
      // Review 08:F19: no cast through `unknown` - the two fields this screen reads that api/types.ts Camera does not declare yet
      // (`area_id`: sent for a camera with its own address; `online`: not sent by the current backend, kept as it was read)
      const x: typeof c & { area_id?: string | null; online?: boolean | null } = c;
      return { id: x.id, name: x.name, ok: x.can_view_live !== false && x.recorder_enabled !== false && x.online !== false, room: x.area_id ?? null };
    });
  } catch {
    return [];
  }
}

const SCENE_ICON: [RegExp, string][] = [[/בוקר|morning/i, 'morning'], [/יציאה|leave|away/i, 'leave'], [/ערב|evening/i, 'evening'], [/לילה|night|sleep/i, 'night'], [/חזרה|arrive|home/i, 'arrive']];

export async function loadScenes(): Promise<HScene[]> {
  try {
    const r = await httpAutomations.list({ kind: 'scene', limit: 200 } as never);
    return r.items
      .filter((s: AutoItem) => !s.hidden && s.state !== 'invalid' && s.can.run)
      // HOME-FAVORITES-2500 (Q75): canEdit = the server's can.edit and scene.manage at ANY scope (a floor-scoped home manager; was installation only)
      .map((s: AutoItem) => ({
        id: s.id, name: s.name, rooms: s.areas.map((a) => a.id), canRun: s.can.run, canEdit: s.can.edit && canAnywhere('scene.manage'), sensitive: s.sensitive, unknownEffects: !!s.unknown_effects,
        icon: SCENE_ICON.find(([re]) => re.test(s.name))?.[1] ?? 'scenes', does: s.description || s.sentence || '', lastRun: s.last_run?.at ?? null,
      }));
  } catch {
    return [];
  }
}

const SEVERITY_TONE: Record<string, HAlert['tone']> = { critical: 'warn', alert: 'warn', info: 'info' };
const CATEGORY_ICON: Record<string, string> = { doors: 'door', door: 'door', water: 'drop', leak: 'drop', battery: 'battery', intercom: 'bell', camera: 'cam', security: 'shield' };

export function relTime(iso: string, now = Date.now()): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '';
  const min = Math.round((now - t) / 60000);
  if (min < 1) return tr('עכשיו');
  if (min < 60) return min === 1 ? tr('לפני דקה') : tr('לפני {min} דקות', { min });
  const d = new Date(t);
  const z = homeZone(); // FIX-MH4-2572 (MH4-05): the installation's zone
  const hm = d.toLocaleTimeString(uiLocale(), { hour: '2-digit', minute: '2-digit', timeZone: z });
  const today = ymdIn(now, z) === ymdIn(d, z);
  return today ? tr('היום, {hm}', { hm }) : `${d.toLocaleDateString(uiLocale(), { day: 'numeric', month: 'numeric', timeZone: z })}, ${hm}`;
}

/** Throws when the read fails: "no alerts" is said only of a list that came (LOAD-FAILED-2820). */
export async function loadAlerts(): Promise<HAlert[]> {
  const r = await notify().list({ state: 'all', limit: 40 } as never);
  return r.notifications.map((n) => ({
    id: n.id, tone: n.state === 'open' ? SEVERITY_TONE[n.severity] ?? 'info' : 'ok', icon: CATEGORY_ICON[n.category] ?? (n.door ? 'door' : 'bell'),
    text: [n.title, n.place_name].filter(Boolean).join(' · '), when: relTime(n.last_at), open: n.state === 'open', canAck: n.can_ack, link: n.link, door: n.door,
  }));
}

/** The alerts part of the home's data after a read: a failed one keeps the list that came before and says that it failed. */
export async function readAlerts(before: HAlert[] = [], read: () => Promise<HAlert[]> = loadAlerts): Promise<Pick<HomeData, 'alerts' | 'alertsFailed'>> {
  const l = await readLoad(read);
  return l.at === 'ready' ? { alerts: l.value, alertsFailed: false } : { alerts: before, alertsFailed: true };
}

/** The line under "alerts": nothing is said to be fine while the list is not known. */
export function alertsLine(d: Pick<HomeData, 'alerts' | 'alertsFailed'>): string {
  if (d.alertsFailed) return tr('ההתראות לא נטענו');
  const n = d.alerts.filter((a) => a.open).length;
  return n === 0 ? tr('אין שום דבר שדורש טיפול') : n === 1 ? tr('דבר אחד מחכה לך') : tr('{n} דברים מחכים לך', { n });
}

const DAY = 86_400_000;
const HE_DAYS = [tr('א׳'), tr('ב׳'), tr('ג׳'), tr('ד׳'), tr('ה׳'), tr('ו׳'), tr('ש׳')];

function startOfDayLocal(at: number): number {
  const d = new Date(at);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** The place of a sum by its name: an area, a unit, and for shared meters - or for a person who may not see the units - the floor. */
const placeName = (a: TotalsArea): string => a.name ?? (a.unit_label ? unitName(a.unit_kind, a.unit_label) : (a.floor_name ?? tr('שאר הבית')));

/** The step of the chart's scale: at most seven lines, for a home of 3 kWh in an hour and for a building of 5,000 in a day. */
export function scaleStep(max: number): number {
  if (max <= 30) return max > 12 ? 5 : max > 4 ? 2 : max > 2 ? 1 : 0.5;
  const unit = 10 ** Math.floor(Math.log10(max / 5));
  return unit * ([1, 2, 5].find((n) => max / 5 <= n * unit) ?? 10);
}

/** The mean of the numbers known; 0 when none is. An hour or a day nobody measured is not a 0 in it. */
const mean = (v: readonly number[]): number => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0);

/** What the page of electricity shows, from two answers of the server: eight days by hour and the weeks by day (`w0` = the start of this week). */
export function energyView(hours: TotalsPage, days: TotalsPage, now: number, w0: number, note: (area: string | null) => string = () => ''): HEnergy {
  if (hours.reason === 'no_meters') return { total: null, below: '', virtual: null, today: [], usual: [], week: [], byRoom: [], price: null };
  const d0 = startOfDayLocal(now);
  const round = (v: number) => Math.round(v * 100) / 100;
  const today = new Array<number | null>(new Date(now).getHours() + 1).fill(null);
  const before: number[][] = Array.from({ length: 24 }, () => []);
  for (const p of hours.points ?? []) {
    const [t, h] = [Date.parse(p.t), new Date(p.t).getHours()];
    if (p.total === null) continue;
    if (t < d0) before[h].push(p.total);
    else if (h < today.length) today[h] = (today[h] ?? 0) + p.total;
  }
  const week = new Array<number | null>(7).fill(null);
  const weeks: number[][] = Array.from({ length: 7 }, () => []);
  for (const p of days.points ?? []) {
    const [t, wd] = [Date.parse(p.t), new Date(p.t).getDay()];
    if (p.total === null) continue;
    if (t < w0) weeks[wd].push(p.total);
    else week[wd] = (week[wd] ?? 0) + p.total;
  }
  const rooms = new Map<string, { v: number; note: string }>();
  for (const a of hours.areas) {
    const n = placeName(a);
    rooms.set(n, { v: (rooms.get(n)?.v ?? 0) + (a.today ?? 0), note: rooms.get(n)?.note || note(a.id === '_none' ? null : a.id) });
  }
  const said = saidOf(hours, hours.today);
  return {
    total: hours.today.total,
    below: said.below,
    virtual: said.virtual,
    today: today.map((v) => (v === null ? null : round(v))),
    usual: before.map((v) => round(mean(v))),
    week: HE_DAYS.map((label, i) => [label, week[i] === null ? null : round(week[i] as number), round(mean(weeks[i]))]),
    byRoom: [...rooms].sort((a, b) => b[1].v - a[1].v).map(([n, r]): [string, number, string?] => (r.note ? [n, round(r.v), r.note] : [n, round(r.v)])),
    price: null,
  };
}

/** Today by hour and the usual hour (the mean of the same hour over the 7 days before), this week by day and the usual day (the mean of
 * the 4 weeks before), and today by room - of all the meters the person may see, in the numbers of the meters page (api/electricity-totals.ts).
 * MULTI-BUILDING-HOME-2500 (Q67): `building` = the chosen building; `note` = "גם ב..." of a place that serves another one too. */
export async function loadEnergy(building: string | null = null, note?: (area: string | null) => string): Promise<HEnergy | null> {
  if (!canAnywhere('energy.view')) return null;
  const now = Date.now();
  const d0 = startOfDayLocal(now);
  const w0 = d0 - new Date(now).getDay() * DAY;
  const ask = (from: number, by: 'hour' | 'day') => energyTotals({ building, from: new Date(from).toISOString(), to: new Date(now).toISOString(), by });
  try {
    const [hours, days] = await Promise.all([ask(d0 - 7 * DAY, 'hour'), ask(w0 - 28 * DAY, 'day')]);
    return energyView(hours, days, now, w0, note);
  } catch {
    return null;
  }
}
