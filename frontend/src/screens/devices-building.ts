import { LitElement, html, nothing, type PropertyValues } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { repeat } from 'lit/directives/repeat.js';
import '../components/sw-page';
import '../components/sw-badge';
import '../components/sw-icon';
import '../components/sw-kpi';
import { isScrollLocked } from '../components/scroll-lock';
// CR-HOME-LAZY-2440: <area-quick-sheet> (AREAPOPUP-297, the area quick-control pop-up) is a chunk of its own now, fetched at the first press (renderQuickSheet)
import { pressTarget, type Box, type QuickMode } from './area-quick-logic';
import { elevatorsAccess, refreshElevatorsVisibility } from '../elevators/access'; // CR-INFRA-ELEVATORS: the home tiles
import type { Elevator } from '../api/elevators';
import { refreshTemperatureVisibility, temperatureAccess } from '../temperature/access'; // CR-INFRA-TEMPERATURE phase 3: the home widget (idea 12)
import type { TempUnit } from '../api/temperature';
import { loadHomeGeneratorsChecked } from '../generator/access'; // GENWIDGET 2.9.3: the home generator widget
import { generatorsAvailable } from '../generator/home-widget-model';
import { loadHomeDoorsChecked } from '../door-windows/access'; // DOORWIN2-295: the home doors widget
import { doorsWidgetAvailable, type DoorsWidgetData } from '../door-windows/home-widget-model';
import { doorWindowsTabOn, noticesModuleOn } from '../shell/nav';
import { getBuildingPresence, type BuildingSnapshot } from '../api/building-presence'; // PRESENCE-2280: the home presence widget
import { presenceWidgetAvailable } from './building-presence-widget';
import { areaPresence, presenceAfterRead } from '../api/building-presence-logic'; // PRESENCE-COMPACT-2310: the area window's quiet presence line
import { loadHomeNoticesChecked, noticesWidgetAvailable, noticesWidgetOffered, type NoticesWidgetData } from '../notices/home-widget'; // NOTICEPAGE-295: the home notice board widget
import type { LiveSummaryItem } from '../api/generator';
import '../components/sw-state-panel';
import '../components/sw-button';
import './devices-bulk';
import { tr as trn } from '../i18n/msg/place-names'; // RENAME-PLACES-2860
import type { PlaceKind } from '../api/place-names';
import type { PlaceRename } from './place-rename'; // its own chunk, fetched when it is asked for
import type { IconName } from '../components/sw-icon';
import { canAnywhere, isApi, session } from '../api/session';
import { pl } from '../i18n/polish';
import { tr as trTime } from '../i18n/msg/time'; // CR-I18N-DATES-2442: the relative-time words of agoHe
import { ApiError, describeError, patch } from '../api/client';
import { getSettings } from '../api/media';
import { invalidateSettings } from '../api/prefs';
import { LiveController } from '../api/live-refresh'; // HOMELIVE-295
import { hl } from '../i18n/home-live';
import { haPushLive, subscribeHa } from '../api/ha-entry';
import type { HaSyncState } from '../api/ha';
import { ALARM_HE, alarmWarm, getDevicesTree, mergeAlarm, refreshDevicesFromHa } from '../api/devices-entry';
import type { DeviceArea, DeviceCounts, DeviceFloor, DeviceTree } from '../api/devices';
import { mapHrefForArea } from '../api/plan-links';
import { loadTree as loadCatalogTree } from '../api/catalog';
import type { Floor as PlanFloor } from '../api/types';
// PERF-HOME-DEVICES-2342: the plan view's map (<explore-floor-map>, with the plan canvas) is a lazy chunk, fetched only when the plan view renders (renderPlanView)
// GATE2342-A: through the shell's loader (updated()), which upgrades it with its .floorId - an in-place upgrade ran its load() for no floor
// CR-HOME-LAZY-2440: the same loader brings the home's own on-demand parts (shell/lazy-screens HOME_PANELS): the tiles' panel, the area
// quick sheet, the edit panels and the multi-building site view are no longer imported here - each tag is rendered when first needed
import { loadPendingScreens, screenDefined, warmHomePanels, whenScreen } from '../shell/lazy-screens';
import type { DevicesBulkMenu } from './devices-bulk';
import { bidi, ltrNum } from '../i18n/bidi';
import type { BulkKind } from '../api/device-bulk';
import type { BulkRequest, DevicesBulkDialog } from './devices-bulk';
import { applyDevicesPrefs, DEVICES_PREFS_DEFAULT, loadDevicesPrefs, type DevicesPrefs } from './devices-style';
import { DevicesLayoutController, titleOf, type LayoutGrid, type MeasuredGrid } from './devices-layout';
import type { ItemsFilter } from './devices-tiles-panel'; // CR-HOME-LAZY-2440: the type only - the panel's module is a lazy chunk
import { TILE_KINDS } from '../api/devices-entry';
import type { ItemsScope, TileKind } from '../api/devices';
import { effectiveTileSetting, TileLayoutController } from '../api/tile-layout';
import { onRouteChange, parseRoute, pushRoute, replaceRoute } from '../router';
import { phoneRestricted } from '../shell/phone';
import { notifyScreenViews, registerScreenView } from '../shell/screen-view';
import './home-widgets';
import './home-ambient-bar';
import { AMBIENT_WIDGETS } from './home-ambient-bar';
import { infoStyleFor, loadScreenDisplay, BULK_IDLE_DEFAULT, FLOOR_TITLE_LINES_DEFAULT, INFO_STYLE_DEFAULT, type BulkIdle, type FloorTitleLines, type InfoStyle } from '../api/screen-display';
import {
  areaQuick, climateQuick, editDrawerReserved, effectiveScreen, floorCardsMax, floorCardsSplit, HOME_SCREEN_DEFAULT, homeAlerts, isTabletLandscape, loadHomeScreen, rowQuickMax,
  saveHomeScreen, screenFormBody, showRoomTemp, summaryKindsShown, tileQuickMax, tilesUnassignedShown, treeUnassignedShown,
  type HomeScreenForm, type HomeScreenOptions, type PersonalScreen, type QuickKind, type SummaryKind, type TreeUnassigned,
} from '../api/home-screen';
import { looseHint, looseNotice, looseRow, type LooseNotice } from './tree-unassigned';
import { hs } from '../i18n/home-screen';
// (the phone's area sheet draws <devices-area>, defined by the shell's route table - no import here: it imports this module)
// CR-HOME-LAZY-2440: <home-screen-options> and <home-edit-panel> arrive with edit mode (?edit=1), not with the entry chunk
import { renderDrawerToggle, renderHomeDrawer, type HomeDrawerTab } from './home-edit-drawer';
import type { QuickInfo } from './home-widgets';
import {
  getHomeCandidates, HOME_DEFAULT, HOME_PERSONAL_EVENT, HOME_TITLE_DEFAULT, homeViewOf, loadHomeSettings, loadPersonal, moveAmong, NO_DATA, orderFloors, previewData, PHONE_MAX_WIDTH, resolveWidgets, saveHomeSettings, suggestConfig, widgetOn,
  type Direction, type HomeCandidates, type HomeSettings, type HomeView, type QuickAction, type WidgetId, type WidgetItem,
} from '../api/home';
import { demoHome } from './home-demo';
// MULTIBUILDING-HOME-2330: the site level of a multi-building installation (one building: nothing here is drawn)
import { activeOff, bulkTargets, controlBuilding, entryLevel, offSelection, scopeTag, scopeTree, shownBuildings, siteModel, SITE_LEVEL, type SiteBuilding, type SiteModel } from '../api/home-site';
import { getHomeLinks } from '../api/catalog';
import { groupRooms, type FloorSubArea } from '../api/sub-areas'; // FLOOR-SUBAREAS-2850
import { tr as trs } from '../i18n/msg/sub-areas-home';
import { MINI_SITE_LEVEL, miniBuilding, miniModel, type MiniFloor, type MiniModel } from '../xsection/xs-mini-model'; // XS-MINI-WIDGET-2351
import { floorLightsTarget, onXsOptions, xsOptions, type FloorSignal } from '../xsection/xs-model';
import { demoSignals } from '../xsection/xs-data';
import { xt } from '../i18n/xsection';
import { fireReport } from '../xsection/fire-store';
import { navigate } from '../router';
import { multiBuildingOn } from '../api/mapping';
import './mapping-health-chip'; // MAPPING-ASSIST-2330: the site bar's health chip (CR-HOME-LAZY-2440: the chip alone - the settings page and the assistant stay out of the entry chunk)
import type { Building, Floor as CatalogFloor } from '../api/types';
import type { MatchLinks } from '../xsection/xs-model';
import { demoSite } from './home-site-demo';
// CR-HOME-LAZY-2440: <home-site-view> and <home-site-off> are fetched only on a multi-building site
import type { SiteGo } from './home-site-view';
import type { HomeSiteOff, SiteOffBuilding } from './home-site-off';
import { media } from '../api/media-screens-entry';
import { hueOf, SkinController } from '../design/skin';
import { areaIndicators, effectiveRows, floorKinds, loadPersonalRow, lockUnknown, ROW_MAX_PHONE, ROW_MAX_WIDE, splitRow, type AreaRowPersonal, type FloorItem, type Indicator } from '../api/area-row';
import { dayTimeText, timeText } from '../api/day-format';
import { modalKeydown } from '../components/a11y-keys';
import { removeLayer, syncLayer } from '../components/modal-stack';
import { FrameCoalescer } from '../components/frame-coalescer';
import { devicesBuildingStyles } from './devices-building-css';
import { srOnlyStyles } from '../styles/fragments';
// CR-G1-HOME-AREA-2440 (06:DUP-10): the pieces the area screen and the quick sheet share live in devices-shared.ts (the area screen no
// longer imports this module for five small helpers); they stay exported from here for any older importer.
import { alarmTone, findArea as areaById, FIT_MIN_WIDTH, fitStep, jsonClone, REFRESH_WINDOW_MS, ReloadThrottle, routeDevicePush, scrollParentOf, STRUCTURE_FLASH_MS, withConnected } from './devices-shared-entry';
import type { FitLevel } from './devices-shared';
import { tr } from '../i18n/msg/devices';
import { canOpen } from '../shell/can-open';
export { alarmTone, FIT_MIN_WIDTH, REFRESH_WINDOW_MS, scrollParentOf, STRUCTURE_FLASH_MS };

/** Owner notes 2026-09-30: the home route's edit mode is entered by the address (`#/devices/building?edit=1`, from the
 * user menu's "עריכת המסך הראשי"), not by a button on the screen. */
const EDIT_PARAM = 'edit';

/* How tight the screen is packed to fit the viewport without a vertical scroll (owner notes 2026-09-30, item 7): FitLevel 0 = as
 * designed, 1 = smaller tiles / rows, 2 = the smallest (and the secondary strips drop). Stepped up by measuring (devices-shared.ts fitStep). */
/** HOME-SCROLL-2-2530: when a settled packing is measured again (ms after each settle, at most this many per fit key) - see scheduleFitRecheck. */
const FIT_RECHECK_MS = [600, 1500, 3000] as const;
/** HOME-FIT-FOLLOWUPS-2550: the most measures a building switch runs before its first paint (fit 1, fit 2, b's fold, the squeeze) - see packNow. */
const FIT_SYNC_STEPS = 4;

/** The count pills' keys that open the tiles' panel (cameras and sensors are counts only). */
/** The tiles' panel segments (the same list as screens/devices-tiles-panel ITEMS_FILTERS, whose module is a lazy chunk: CR-HOME-LAZY-2440). */
const PANEL_FILTERS: readonly ItemsFilter[] = ['all', 'active', 'inactive', 'unavailable'];

const PILL_KIND: Partial<Record<keyof DeviceCounts, TileKind>> = { lights: 'lights', switches: 'switches', covers: 'covers', climate: 'climate', heating: 'heating', media: 'media', locks: 'locks' };

/** BUILDING-SCOPE-CONTROL-2351: the tooltip of the tiles' panel group control at the site level of a multi-building site. */
const SITE_BULK_HOLD = tr('פעולה קבוצתית זמינה בתוך בניין - בחרו בניין, או "כבה הכל" של האתר');

/** The panel's deep link on the building screen (owner 2026-09-29): `#/devices/building?domain=<kind>[&floor=<id> |
 * &area=<id>][&filter=active|inactive|unavailable]` - the hash-query convention of the other screens (router.ts). */
function panelFromParams(p: URLSearchParams): { kind: TileKind; scope: ItemsScope; id: string; filter: ItemsFilter } | null {
  const kind = p.get('domain') as TileKind | null;
  if (!kind || !TILE_KINDS.includes(kind)) return null;
  const floor = p.get('floor');
  const area = p.get('area');
  const f = p.get('filter') as ItemsFilter | null;
  return { kind, scope: area ? 'area' : floor ? 'floor' : 'building', id: area ?? floor ?? '', filter: f && PANEL_FILTERS.includes(f) ? f : 'all' };
}

function panelParams(kind: TileKind, scope: ItemsScope, id: string, filter: ItemsFilter): URLSearchParams {
  const q = new URLSearchParams({ domain: kind });
  if (scope === 'floor') q.set('floor', id);
  if (scope === 'area') q.set('area', id);
  if (filter !== 'all') q.set('filter', filter);
  return q;
}

/** How long after a manual refresh's answer its own structure_changed push is still expected. */
const INFO_CHOICES: readonly ('bar' | 'cards')[] = ['bar', 'cards']; // HOMEINFO-295: the edit bar's two explicit choices (the options form also offers auto)
const MANUAL_PUSH_GRACE_MS = 1000;

/** "<what> עכשיו / לפני …": seconds under a minute, then minutes, hours, else the date. '' for no / bad time. */
function agoHe(what: string, iso: string | null | undefined, now: number = Date.now()): string {
  if (!iso) return '';
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return '';
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 10) return trTime('{what} עכשיו', { what });
  if (s < 60) return trTime('{what} לפני {n} שניות', { what, n: s });
  const m = Math.round(s / 60);
  if (m < 60) return m === 1 ? trTime('{what} לפני דקה', { what }) : trTime('{what} לפני {n} דקות', { what, n: m });
  const h = Math.round(m / 60);
  if (h < 24) return h === 1 ? trTime('{what} לפני שעה', { what }) : trTime('{what} לפני {n} שעות', { what, n: h });
  return trTime('{what} ב־{at}', { what, at: dayTimeText(new Date(t)) });
}

/** The two timing lines next to the refresh button: when the structure last CHANGED (last_structure_at) and when it
 * was last CHECKED against Home Assistant (last_registry_at - every refresh, changed or not). */
function structureTiming(sync: HaSyncState | null | undefined, now: number = Date.now()): { changed: string; checked: string } {
  if (!sync?.last_registry_at) return { changed: tr('המבנה טרם נטען'), checked: '' };
  return {
    changed: agoHe(tr('המבנה עודכן'), sync.last_structure_at, now) || tr('המבנה לא השתנה מאז ההפעלה'),
    checked: agoHe(tr('נבדק'), sync.last_registry_at, now),
  };
}

/** What a tile / floor row shows for each kind that exists there: icon, "on/total", and whether "on" is the warm state. */
interface CountPill {
  key: keyof DeviceCounts;
  icon: IconName;
  label: string;
  total: number;
  on: number | null;
  warm: boolean;
}

export function pillsOf(c: DeviceCounts): CountPill[] {
  const out: CountPill[] = [];
  if (c.lights) out.push({ key: 'lights', icon: 'light', label: tr('תאורה'), total: c.lights, on: c.lights_on, warm: c.lights_on > 0 });
  if (c.switches) out.push({ key: 'switches', icon: 'bolt', label: tr('מתגים'), total: c.switches, on: c.switches_on, warm: c.switches_on > 0 });
  if (c.covers) out.push({ key: 'covers', icon: 'layers', label: tr('תריסים פתוחים'), total: c.covers, on: c.covers_open, warm: c.covers_open > 0 });
  if (c.climate) out.push({ key: 'climate', icon: 'snow', label: tr('מיזוג פעיל'), total: c.climate, on: c.climate_active, warm: c.climate_active > 0 });
  if (c.heating) out.push({ key: 'heating', icon: 'flame', label: tr('חימום פעיל'), total: c.heating, on: c.heating_active, warm: c.heating_active > 0 });
  if (c.media) out.push({ key: 'media', icon: 'play', label: tr('מסכים דולקים'), total: c.media, on: c.media_on, warm: c.media_on > 0 });
  if (c.locks) out.push({ key: 'locks', icon: 'lock', label: tr('נעולים'), total: c.locks, on: c.locks_locked, warm: false });
  if (c.cameras) out.push({ key: 'cameras', icon: 'camera', label: tr('מצלמות'), total: c.cameras, on: null, warm: false });
  if (c.sensors) out.push({ key: 'sensors', icon: 'sensor', label: tr('חיישנים'), total: c.sensors, on: null, warm: false });
  return out;
}

// i18n-keep-start: demo data: invented names, as the api demo stores
const DEMO_CLIMATE = [{ entity_id: 'climate.lobby', name: 'מזגן לובי', area_name: 'לובי', hvac_mode: 'cool', hvac_action: 'cooling', current_temperature: 24.5, target_temperature: 22, unit: '°C', available: true }];

/** The demo-mode building (also the shell's phone area picker in the bubble skin reads it: no backend, fixture only). */
export const DEMO_DEVICES_TREE: DeviceTree = {
  floors: [
    {
      floor_id: 'ground', name: 'קרקע', level: 0, icon: null,
      counts: { entities: 14, lights: 6, lights_on: 3, switches: 2, switches_on: 1, covers: 2, covers_open: 1, climate: 1, climate_active: 1, heating: 0, heating_active: 0, media: 1, media_on: 0, locks: 1, locks_locked: 1, alarm: 'armed_home', cameras: 1, sensors: 2 },
      areas: [
        { area_id: 'lobby', name: 'לובי', icon: null, floor_id: 'ground', has_camera: true, counts: { entities: 8, lights: 4, lights_on: 3, switches: 1, switches_on: 1, covers: 1, covers_open: 1, climate: 1, climate_active: 1, heating: 0, heating_active: 0, media: 0, media_on: 0, locks: 1, locks_locked: 1, alarm: 'armed_home', cameras: 1, sensors: 1 }, climate: DEMO_CLIMATE, temperature: 23.5, open_count: 0 },
        { area_id: 'kitchen', name: 'מטבח', icon: null, floor_id: 'ground', has_camera: false, counts: { entities: 6, lights: 2, lights_on: 0, switches: 1, switches_on: 0, covers: 1, covers_open: 0, climate: 0, climate_active: 0, heating: 0, heating_active: 0, media: 1, media_on: 0, locks: 0, locks_locked: 0, alarm: null, cameras: 0, sensors: 1 }, climate: [], temperature: 26, open_count: 1 },
      ],
      climate: DEMO_CLIMATE,
    },
    {
      floor_id: 'first', name: 'קומה 1', level: 1, icon: null,
      counts: { entities: 5, lights: 3, lights_on: 0, switches: 0, switches_on: 0, covers: 2, covers_open: 2, climate: 0, climate_active: 0, heating: 0, heating_active: 0, media: 0, media_on: 0, locks: 0, locks_locked: 0, alarm: null, cameras: 0, sensors: 0 },
      areas: [{ area_id: 'office', name: 'משרד', icon: null, floor_id: 'first', has_camera: false, counts: { entities: 6, lights: 3, lights_on: 0, switches: 0, switches_on: 0, covers: 2, covers_open: 2, climate: 2, climate_active: 1, heating: 0, heating_active: 0, media: 0, media_on: 0, locks: 0, locks_locked: 0, alarm: null, cameras: 0, sensors: 0 },
        climate: [
          { entity_id: 'climate.office_1', name: 'מזגן משרד 1', area_name: 'משרד', hvac_mode: 'heat', hvac_action: 'heating', current_temperature: 20.5, target_temperature: 23, unit: '°C', available: true },
          { entity_id: 'climate.office_2', name: 'מזגן משרד 2', area_name: 'משרד', hvac_mode: 'off', hvac_action: 'off', current_temperature: 21, target_temperature: null, unit: '°C', available: true },
        ], temperature: null, open_count: 0 }],
      climate: [],
    },
  ],
  unassigned: { area_id: 'unassigned', name: 'ללא שיוך', counts: { entities: 1, lights: 0, lights_on: 0, switches: 1, switches_on: 0, covers: 0, covers_open: 0, climate: 0, climate_active: 0, heating: 0, heating_active: 0, media: 0, media_on: 0, locks: 0, locks_locked: 0, alarm: null, cameras: 0, sensors: 0 } },
  building: { entities: 20, lights: 9, lights_on: 3, switches: 3, switches_on: 1, covers: 4, covers_open: 3, climate: 1, climate_active: 1, heating: 0, heating_active: 0, media: 1, media_on: 0, locks: 1, locks_locked: 1, alarm: 'armed_home', cameras: 1, sensors: 2 },
  building_climate: DEMO_CLIMATE,
  scoped: false,
  sync: { connected: false, last_snapshot_at: null, last_event_at: null, last_registry_at: null, last_error: null, reconnects: 0, sequence: 0, entities: 20, started_at: null, ha_version: null },
};

/** AREA-HONEST-COUNT-2540 (SCR-10): the locks tile - an open lock is news (stale tone); a lock whose state is not known is neither
 * open nor locked (offline tone, "מצב N מנעולים לא ידוע"); all known and locked = live. */
function lockKpi(c: DeviceCounts): { tone: 'live' | 'stale' | 'offline'; detail: string } {
  const unknown = lockUnknown(c);
  if (c.locks - c.locks_locked - unknown > 0) return { tone: 'stale', detail: tr('יש מנעול פתוח') };
  if (unknown > 0) return { tone: 'offline', detail: unknown === 1 ? tr('מצב מנעול אחד לא ידוע') : tr('מצב {n} מנעולים לא ידוע', { n: unknown }) };
  return { tone: 'live', detail: tr('הכול נעול') };
}

const ZERO: DeviceCounts = { entities: 0, lights: 0, lights_on: 0, switches: 0, switches_on: 0, covers: 0, covers_open: 0, climate: 0, climate_active: 0, heating: 0, heating_active: 0, media: 0, media_on: 0, locks: 0, locks_locked: 0, alarm: null, cameras: 0, sensors: 0 };
function sumCounts(list: DeviceCounts[]): DeviceCounts {
  const out: DeviceCounts = { ...ZERO };
  for (const c of list) {
    for (const k of Object.keys(ZERO) as (keyof DeviceCounts)[]) if (k !== 'alarm') (out[k] as number) += c[k] as number;
    out.alarm = mergeAlarm(out.alarm, c.alarm); // AREA-HONEST-COUNT-2540: the server's rule (api/devices.ts mergeAlarm)
  }
  return out;
}

/** HOME-295: the approved mockup's demo site (3 floors, 8 areas) for `?hs_state=` in demo mode - the evidence specs' states: `site`
 * (normal), `alarm` (the garden's alarm triggered), `offline` (no connection), `empty` (no floors yet), `many` (six floors). The plain
 * demo (no hs_state) keeps DEMO_DEVICES_TREE, which older specs and baselines read. */
function demoTreeFor(state: string): DeviceTree {
  if (!state) return DEMO_DEVICES_TREE;
  if (state === 'empty') return { ...DEMO_DEVICES_TREE, floors: [], unassigned: { area_id: 'unassigned', name: 'ללא שיוך', counts: { ...ZERO, entities: 14, switches: 14 } }, building: { ...ZERO }, building_climate: [] };
  const alarm = state === 'alarm';
  const cl = (id: string, name: string, mode: string, target: number, cur: number) => ({ entity_id: `climate.${id}`, name, area_name: name, hvac_mode: mode, hvac_action: mode === 'off' ? 'off' : mode === 'heat' ? 'heating' : 'cooling', current_temperature: cur, target_temperature: mode === 'off' ? null : target, unit: '°C', available: true });
  const area = (floor: string, id: string, name: string, t: number, c: Partial<DeviceCounts>, climate: ReturnType<typeof cl>[] = []): DeviceArea =>
    ({ area_id: id, name, icon: null, floor_id: floor, has_camera: false, can_bulk: true, counts: { ...ZERO, ...c, entities: 6 }, climate, temperature: t, open_count: 0 });
  const floor = (id: string, name: string, level: number, areas: DeviceArea[]): DeviceFloor => ({ floor_id: id, name, level, icon: null, areas, counts: sumCounts(areas.map((a) => a.counts)), climate: areas.flatMap((a) => a.climate ?? []), can_bulk: true });
  const floors: DeviceFloor[] = [
    floor('g', 'קרקע', 0, [
      area('g', 'lobby', 'לובי', 24.5, { lights: 4, lights_on: 3, climate: 1, climate_active: 1, covers: 1, covers_open: 1, locks: 1, locks_locked: 1, sensors: 3 }, [cl('lobby', 'מזגן לובי', 'cool', 23, 24.5)]),
      area('g', 'living', 'סלון', 25.5, { lights: 4, lights_on: 2, climate: 1, climate_active: 1, covers: 3, covers_open: 1, media: 2, media_on: 1, sensors: 6, cameras: 2 }, [cl('living', 'מזגן סלון', 'cool', 22, 25.5)]),
      area('g', 'kitchen', 'מטבח', 23.1, { lights: 3, switches: 2, switches_on: 1, sensors: 2 }),
      area('g', 'study', 'חדר עבודה', 26, { lights: 2, climate: 1, covers: 1, sensors: 1 }, [cl('study', 'מזגן חדר עבודה', 'off', 24, 26)]),
    ]),
    floor('f1', 'קומה 1', 1, [
      area('f1', 'office', 'משרד', 20.5, { lights: 2, lights_on: 1, climate: 1, climate_active: 1, covers: 1, covers_open: 1, locks: 1, locks_locked: 1 }, [cl('office', 'מזגן משרד', 'heat', 22, 20.5)]),
      area('f1', 'bed', 'חדר שינה', 23.4, { lights: 3, climate: 1, covers: 1, locks: 1, locks_locked: 1 }, [cl('bed', 'מזגן חדר שינה', 'off', 23, 23.4)]),
      area('f1', 'kids', 'חדר ילדים', 24, { lights: 2, climate: 1, climate_active: 1, covers: 1, covers_open: 1 }, [cl('kids', 'מזגן ילדים', 'cool', 24, 24)]),
    ]),
    floor('yd', 'חצר', 2, [area('yd', 'garden', 'גינה', 28, { lights: 6, lights_on: 2, switches: 1, locks: 1, locks_locked: 1, cameras: 2, alarm: alarm ? 'triggered' : 'armed_away' })]),
  ];
  if (state === 'many') {
    for (const [i, n] of ['קומה 2', 'קומה 3', 'גג'].entries()) floors.push(floor(`m${i}`, n, 3 + i, [area(`m${i}`, `m${i}a`, `משרד ${i + 2}`, 22 + i, { lights: 3, lights_on: i, climate: 1, covers: 2 }, [cl(`m${i}`, `מזגן ${i + 2}`, 'off', 23, 22)])]));
  }
  const building = sumCounts(floors.map((f) => f.counts));
  building.alarm = alarm ? 'triggered' : 'armed_home';
  return { ...DEMO_DEVICES_TREE, floors, unassigned: { area_id: 'unassigned', name: 'ללא שיוך', counts: { ...ZERO, entities: 3, lights: 1, switches: 1, sensors: 1 } }, building, building_climate: floors.flatMap((f) => f.climate), can_bulk: true };
}
// i18n-keep-end

type BuildingLayout = 'cards' | 'tiles' | 'plan';
export const LAYOUT_KEY = 'sw.devices.layout';

/** The viewer's own choice, or null when they never toggled (then הגדרות › חשמל והתקנים › devices.default_view decides). */
function readLayout(): BuildingLayout | null {
  try {
    const v = localStorage.getItem(LAYOUT_KEY);
    return v === 'tiles' || v === 'cards' || v === 'plan' ? v : null;
  } catch {
    return null;
  }
}

function writeLayout(l: BuildingLayout) {
  try {
    localStorage.setItem(LAYOUT_KEY, l);
  } catch {
    /* private mode: the choice lasts for this visit only */
  }
}

/** The tree panel's collapsed floors (a JSON array of floor ids), per user and device; default: every floor open. */
const TREE_COLLAPSED_KEY = 'sw.devices.treeCollapsed';

function readCollapsed(): Set<string> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(TREE_COLLAPSED_KEY) ?? '[]');
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

function writeCollapsed(ids: Set<string>) {
  try {
    localStorage.setItem(TREE_COLLAPSED_KEY, JSON.stringify([...ids]));
  } catch {
    /* private mode: the choice lasts for this visit only */
  }
}

/** FLOOR-SUBAREAS-2850: the sub-areas this person opened, in this browser: one memory for the tree, the card and the tiles. Without a word here one is
 * closed, so that a large floor fits the screen. */
const openSubsKey = (): string => `sw.devices.subAreas.${session.me?.user.id || 'local'}`;

function readOpenSubs(): Set<string> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(openSubsKey()) ?? '[]');
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

/** One sub-area of a floor as the screen shows it when it is picked. */
interface FloorPart {
  sub: FloorSubArea;
  floor: DeviceFloor;
}

function anythingOn(c: DeviceCounts): boolean {
  return c.lights_on + c.switches_on + c.covers_open + c.climate_active + c.heating_active + c.media_on > 0;
}

/** The data-counts attribute of an area row: the pills it shows (the sensors count drops with devices.show_sensors). */
function countsAttr(pills: CountPill[]): string {
  return pills.map((p) => `${p.key}:${p.on === null ? p.total : `${p.on}/${p.total}`}`).join(' ');
}

/**
 * חשמל והתקנים › המבנה (CR-007 slice 1, read-only): the building's live counts, then Home Assistant's floors in level
 * order, each with its areas as tiles that open the area screen. Everything here is a projection of the synced HA
 * catalogue; a state push on /ha/ws makes the screen refetch (no local mutation, so the counts always say what the
 * backend last computed). No single-entity controls here - a lit light is a warm tile; the area screen controls one
 * device.
 *
 * CR-007 slice 3 (owner feedback on 0.1.115: "add the mockup's layout, do not remove the current one") - two
 * presentations of the same data and the same actions, chosen with "פריסה: כרטיסים | אריחים" and remembered per viewer
 * (localStorage, LAYOUT_KEY):
 * - "כרטיסים" (default, the approved mockup's board 1): a tree panel on the inline-start side ("כל המבנה", floors as
 *   group headers with a "⋯" menu, area rows with a state dot, the lit count and a hover "כבה אזור"), and the main
 *   column's floor cards (header with the lit count and "כבה קומה ▾", one row per area with its state chips, footer
 *   "פתח קומה"). Choosing a floor in the tree (or "פתח קומה", or the floor card's title) narrows the cards to that
 *   floor. Owner feedback 2026-09-29: a click on an area row ENTERS the area; hovering it (or focusing it with the
 *   keyboard) shows the area popover as a summary - state chips, the quick actions, "כבה הכל באזור · אישור" and
 *   "פתח אזור ›" - and the row's own "⋯" opens the same popover on a touch screen (devices-bulk-menu `hover`).
 * - "אריחים": the slice-1 floor sections with area tiles, each tile with its "⋯" popover.
 * Owner feedback 2026-09-29 ("hide empty domains"): a building counter of a domain the installation has no entity of
 * at all is not shown (no "0/0 אין במבנה"), nor a lit count where there is no light; the pills show present kinds only.
 * The bulk actions exist only for a holder of devices.control_bulk and only where the tree says the server would
 * accept them (`can_bulk`); every one opens the confirmation dialog (devices-bulk-dialog), which alone sends, and the
 * tree refetches when a bulk action ends. "הצג על המפה" of the mockup waits for the HA area ↔ plan room link (CR-007
 * §7.1), which does not exist yet: nothing on this screen pretends to know where an area is on a map.
 */
@customElement('devices-building')
export class DevicesBuilding extends LitElement {
  @state() private tree: DeviceTree | null = null;
  @state() private error = '';
  @state() private forbidden = false;
  /** CR-015: how many approved screens this user may see (media.read); null = not known yet / not readable. Feeds `resolveWidgets`. */
  @state() private mediaScreens: number | null = null;
  /** CR-INFRA-ELEVATORS: the elevators the viewer sees (empty = no tiles at all; null = not read yet). */
  @state() private elevators: Elevator[] | null = null;
  @state() private elevatorsStale = false;
  /** CR-INFRA-TEMPERATURE phase 3: the temperature units for the home widget (empty = no widget; the installation may switch it off). */
  @state() private tempUnits: TempUnit[] = [];
  @state() private tempStale = false;
  @state() private tempWidget = false;
  /** GENWIDGET 2.9.3: the generators the viewer sees (empty = no widget at all). */
  @state() private generators: LiveSummaryItem[] = [];
  /** DOORWIN2-295: the doors widget's data (none = no widget at all); polled by the HOMELIVE-295 live controller below. */
  @state() private doorsData: DoorsWidgetData = { windows: null, emergency: null };
  /** NOTICEPAGE-295: the notices widget's data (none = no widget at all); polled by the live controller below. */
  @state() private noticesData: NoticesWidgetData = { notices: null, emptyMode: 'hide' };
  /** PRESENCE-2280: the building presence answer (null = not read, or the caller may not see it: then there is no presence widget at all). */
  @state() private presenceSnap: BuildingSnapshot | null = null;
  /** FIX-FE3-2571 (FE3-16): failed presence reads in a row - after STALE_FAILS the last answer is dropped, as the chip does (FE2-12) */
  private presenceFails = 0;
  /** HOMELIVE-295: ONE controller for every live read of this screen (the tree, the elevators, the temperature units, the generators): polls
   * only while the page is visible and online, catches up on visibility / focus / pageshow / online, backs off on failures (api/live-refresh.ts). */
  private readonly live = new LiveController();
  /** The sources whose FIRST read failed: they keep being polled (a phone that woke up offline must recover without a manual refresh). */
  private readonly firstReadFailed = new Set<string>();
  /** The last tree read failed while an older tree is on screen: shown as the tiny stale dot on the refresh button. */
  private treeFailed = false;
  @state() private sync: HaSyncState | null = null;
  private stop: (() => void) | null = null;
  private loading = false;
  private loadAgain = false;
  /** Owner feedback on 0.1.115: the mockup's tree + floor cards (default) or the slice-1 tiles, per viewer. CR-007 6a:
   * a viewer who never toggled opens on the installation's devices.default_view; their own toggle wins from then on. */
  @state() private layout: BuildingLayout = readLayout() ?? DEVICES_PREFS_DEFAULT.defaultView;
  private layoutChosen = readLayout() !== null;
  /** CR-007 6a: style, density, sensors count, climate strip (הגדרות › חשמל והתקנים). */
  @state() private prefs: DevicesPrefs = DEVICES_PREFS_DEFAULT;
  /** POLISH-295: the clock, the weather, Shabbat and the alarm as a thin header bar (default) or as the large cards (home.info_style). */
  @state() private infoStyle: InfoStyle = INFO_STYLE_DEFAULT;
  /** POLISH-CONTROL-297 (owner decisions 2026-10-27): the floor-name clamp of the card headers and whether an idle bulk button is disabled. */
  @state() private floorTitleLines: FloorTitleLines = FLOOR_TITLE_LINES_DEFAULT;
  @state() private bulkIdle: BulkIdle = BULK_IDLE_DEFAULT;
  /** HOMEINFO-295: may this caller change the installation's info style from the layout editor (system.configure)? Demo: yes, in memory. */
  @state() private infoCanEdit = false;
  /** The cards drawn by the last render (edit mode in the thin-bar style draws fewer than all): a drag / move index counts these. */
  private cardIds: WidgetId[] = [];
  /** K88 plan view: the plan floors of the catalogue (the map's floors, not the platform's), the chosen one, and the
   * area summary opened by a room tap. */
  @state() private planFloors: PlanFloor[] = [];
  @state() private planFloorId: string | null = null;
  @state() private planPop: { area: DeviceArea; x: number; y: number } | null = null;
  /** CR-HOME-RELOAD-2436 (06:DB-1): the plan floors' catalogue read - idle until the plan view first shows, then loading / ready, or error
   * (the panel says so, with a retry; it no longer spins forever). */
  @state() private planState: 'idle' | 'loading' | 'ready' | 'error' = 'idle';
  /** Release 0.1.149: the user's own choice of what shows next to an area's name (a holder of screen.personalize), over prefs.areaRow. */
  @state() private personalRow: AreaRowPersonal | null = null;
  private prefsReady: Promise<void> = Promise.resolve();
  /** The tree's selection in the cards layout: every floor, or one floor id. */
  @state() private selected = 'all';
  /** FLOOR-SUBAREAS-2850: the sub-area picked inside the selected floor; '' = the whole floor. */
  @state() private sub = '';
  @state() private openSubs: Set<string> = readOpenSubs();
  /** The tree panel's collapsed floors (their area rows are not drawn); a floor that gets selected opens again. */
  @state() private collapsed: Set<string> = readCollapsed();
  /** Bubble phase C: the skin in force mirrored on the host (the bubble rules key on it; the rows carry a hue ring there). */
  private skin = new SkinController(this);
  /** CR-007 HA refresh: "מבנה עודכן" shown for a few seconds after a structure_changed push refetched the tree. */
  @state() private structureFlash = false;
  /** The manual "רענן מ-Home Assistant" request in flight, and its outcome line (error / "no change"). */
  @state() private refreshing = false;
  @state() private refreshNote = '';
  private flashTimer = 0;
  /** CR-G1-HOME-AREA-2440 (06:PERF-6): the stale dot as last drawn, and the quiet 15 s check that redraws only when it should change (an
   * old answer turns stale with time alone). This replaced a 15 s ticker that re-rendered and re-measured the whole screen. */
  @state() private stale = false;
  private staleTimer = 0;
  private checkStale = () => {
    if (!document.hidden && this.isStale() !== this.stale) this.stale = !this.stale;
  };
  /** Until when a structure_changed push is taken as the echo of this user's own manual refresh (no second fetch). */
  private manualUntil = 0;
  /** Owner 2026-09-29: the summary tiles' shape (ui.tile_layout, resolved; `data-tile-layout` on the host). */
  private tiles = new TileLayoutController(this);
  /** The tiles' panel: which kind, over which scope (null = closed). Mirrors the route's `domain` / `floor` / `area`. */
  @state() private panel: { kind: TileKind; scope: ItemsScope; id: string; name: string; filter: ItemsFilter } | null = null;
  private offRoute: (() => void) | null = null;
  /** The panel's history entry was pushed by this screen (Back / close go back over it). */
  private pushedPanel = false;
  /** Owner notes 2026-09-30: the installation's home settings (title, floor order, widgets) as saved, and - only while the
   * layout editor is open - the draft being edited next to the layout (saved together by "שמור"). */
  @state() private homeSaved: HomeSettings = HOME_DEFAULT;
  @state() private homeDraft: HomeSettings | null = null;
  /** What the draft started from (its floor order is the full current order, so a reorder is a plain comparison). */
  private homeBase: HomeSettings = HOME_DEFAULT;
  @state() private candidates: HomeCandidates | null = null;
  @state() private candidatesError = '';
  /** How tight the tiles / rows are packed so the whole screen fits the viewport (FitLevel). */
  @state() private fit: FitLevel = 0;
  /** HOME-SCROLL-FIX-2530: one step past fit 2, for direction b only - its widget column still reaches below a short screen (1280x800,
   * 1366x768, a landscape tablet), so its cards fold their headings and the clock reads at the display size (home-widgets `data-fold`). */
  @state() private fitFold = false;
  /** HOME-SCROLL-2-2530: the last step, for every direction - the tightest packing (and b's fold) still scrolls on a short screen (the
   * tiles view at 1366x768, a landscape tablet): the top bar (the page title, the page's own block spacing) and the floor tiles
   * compress (`data-squeeze` on sw-page and .page-body; devices-building-css.ts). Tokens only; a screen that fits never gets here.
   * HOME-SCROLL-3-2530: direction a's band of large cards (the cards info style) folds on the same step (home-widgets `data-squeeze`). */
  @state() private fitSqueeze = false;
  /** HOME-SCROLL-2-2530: the settled packing's re-measures (scheduleFitRecheck): how many were booked for this fit key, and the pending one. */
  private fitRechecks = 0;
  private fitRecheckTimer = 0;
  /** `?edit=1` was seen and acted on (entered, or refused): not again until the parameter goes and comes back. */
  private editHandled = false;
  private wasEditing = false;
  private fitTimer = 0;
  /** DOMUS-DEFAULT-2439: the page body's size is watched - a card that grows after this element's last update (a child that renders
   * later, a font) is measured too. The fit used to be measured only after this element's own updates, so such a late growth of a
   * pixel or two left a control screen scrolling at the loosest packing (tablet 1024x768, a building of a site, the domus skin). */
  private fitObs: ResizeObserver | null = null;
  private fitObserved: Element | null = null;
  /** HOME-FIT-FOLLOWUPS-2550: the page area (the shell's scroll container) and each of its own children are watched too - what grows
   * there without resizing the page body (the shell's setup hint arriving above the screen, a banner) was measured only on the recheck
   * timers, so a slow device scrolled for 1.5-3 s (and not at all once those were spent). See watchPageArea. */
  private fitAreaObs: ResizeObserver | null = null;
  private fitArea: HTMLElement | null = null;
  private fitAreaKids = new WeakSet<Element>();
  /** XBROWSER-FIX-2620: the frame that observes the page area's new children (onPageArea). */
  private fitAreaRaf = 0;
  /** The widget whose settings are open in edit mode (a card's "הגדרות" button, or its row). */
  @state() private openWidget: WidgetId | '' = '';
  /** HOME-EDIT-DRAWER-2351: edit mode's drawer (home-edit-drawer.ts) - open or closed (Escape), and its tab. */
  @state() private drawerOpen = true;
  @state() private drawerTab: HomeDrawerTab = 'home';
  /** The layout editor's card selection as last seen: a new pick switches the drawer to the card tab. */
  private drawerSel: string | null = null;
  /** Focus moves into the drawer after the next render (edit mode entered, or the drawer opened from the bar). */
  private drawerFocus = false;

  // ---------------------------------------------------------------------------------- HOME-295 (owner answers on the home mockup round 2)
  /** The installation's display options (home.screen) and this user's own (home.personal.screen, screen.personalize). */
  @state() private screenSite: HomeScreenOptions = HOME_SCREEN_DEFAULT;
  @state() private screenPersonal: PersonalScreen = {};
  /** The screen editor's draft of the options (saved with "שמור", like the rest of the editor). */
  @state() private screenDraft: HomeScreenForm | null = null;
  private screenBase: HomeScreenForm | null = null;
  /** Phone: the floor tree in a bottom sheet. */
  @state() private treeSheet = false;
  /** A11Y-POLISHED-2342: the phone tree sheet as last rendered, and whether its close came from the keyboard (focus goes back to
   * the tree button then; after a tap it is left alone, as in the quick-control sheet). */
  private treeSheetShown = false;
  private treeSheetByKey = false;
  /** AREAPOPUP-297: the area quick-control pop-up - the pressed area, its shape (home.screen.desktop_area / phone_area) and where it grows from. */
  @state() private quick: { area: DeviceArea; floorName: string; mode: QuickMode; origin: Box | null } | null = null;
  /** The alert rows the viewer confirmed ("אישור"): hidden until the alarm clears and triggers again. */
  @state() private acked: string[] = [];
  /** The area whose blinds' open / stop / close choice is open (tile_blinds = pct). */
  @state() private coverMenu = '';
  /** The tree's "more floors" list is open (many_floors = more). */
  @state() private treeMore = false;
  /** TREE-HIDE-UNASSIGNED-2331: the "ללא שיוך" row's "⋯" menu is open, and the undo notice after "הסתר מהעץ". */
  @state() private looseMenu = false;
  @state() private looseNote: LooseNotice | null = null;
  private looseTimer = 0;
  /** Demo only (`?hs_state=alarm|offline|empty|many`): the states of the approved mockup without a backend, for the evidence specs. */
  private demoState = '';

  // ------------------------------------------------------------------ MULTIBUILDING-HOME-2330: the site level
  /** The catalogue's buildings (as this caller sees them) and the home-system mapping rows; null until read (= one-building home). */
  @state() private siteSrc: { buildings: (Building & { floors?: CatalogFloor[] })[]; links: (MatchLinks & { buildings?: { area_id: string; building_id: string }[] }) | null; siteName: string } | null = null;
  /** MAPPING-ASSIST-2330 (owner 31.10): the multi-building view is OFF until switched on (home.multi_building); off = the one-building home
   * exactly as before, whatever the mapping says. */
  @state() private multiOn = false;
  private onMulti = (e: Event) => {
    this.multiOn = (e as CustomEvent<{ enabled: boolean }>).detail?.enabled === true;
    this.levelReady = false;
    if (this.multiOn && !this.siteSrc && isApi()) void this.loadSite();
  };
  // ------------------------------------------------------------------ XS-MINI-WIDGET-2351: the mini cross-section widget
  /** The catalogue's buildings with their floors and the mapping rows, read once - only when the widget is on or being edited (it is off by
   * default, so a home without it never asks); null = not read. With the multi-building view on, the site's own read (siteSrc) is used. */
  @state() private xsCat: { buildings: (Building & { floors?: CatalogFloor[] })[]; links: MatchLinks | null } | null = null;
  private xsCatAsked = false;
  /** The floor whose lights popup is open (from the widget's lights chip). */
  @state() private xsLightsOf: FloorSignal | null = null;
  private offXs: (() => void) | null = null;

  /** SITE_LEVEL or a building id: what the home shows on a multi-building site. */
  @state() private level: string = SITE_LEVEL;
  private levelReady = false;
  private siteMemo: { tree: DeviceTree | null; src: unknown; hide: boolean; out: { model: SiteModel; shown: SiteBuilding[] } | null } | null = null;
  /** The scope tag of the counters this render draws ('' = one building). */
  private kpiTag = '';
  /** BUILDING-SCOPE-CONTROL-2351: the building "הצג ושלוט" acts in ('' = the one-building home or the site level: as before), and whether
   * this render is the site level of a multi-building site (no group action over every building from the tiles' panel). */
  private ctlBuilding = '';
  private atSiteLevel = false;
  /** The areas of the building shown (null = the whole site / one building): the elevators widget follows them. */
  private scopeAreas: Set<string> | null = null;

  /** The site model and the buildings this viewer is shown, or null = the one-building home exactly as before (fewer than two
   * buildings shown, or no area resolves to a building). */
  private site(): { model: SiteModel; shown: SiteBuilding[] } | null {
    const src = this.multiOn ? this.siteSrc : null;
    const hide = this.screenPersonal.hide_shared === true;
    const m = this.siteMemo;
    if (m && m.tree === this.tree && m.src === src && m.hide === hide) return m.out;
    let out: { model: SiteModel; shown: SiteBuilding[] } | null = null;
    const model = src ? siteModel(src.buildings, this.tree, src.links, src.siteName) : null;
    if (model) {
      const shown = shownBuildings(model, hide);
      if (shown.length >= 2) out = { model, shown };
    }
    this.siteMemo = { tree: this.tree, src, hide, out };
    return out;
  }

  /** The catalogue and the mapping rows (read once; the home links change only in the floors screen). */
  private async loadSite() {
    try {
      this.multiOn = await multiBuildingOn();
      if (!this.multiOn) return; // the one-building home: the catalogue and the rows are not even read
      const [cat, links] = await Promise.all([loadCatalogTree(), getHomeLinks().catch(() => null)]);
      const buildings = cat.sites.flatMap((s) => s.buildings ?? []);
      this.siteSrc = { buildings, links, siteName: cat.sites[0]?.name ?? '' };
    } catch {
      this.siteSrc = null; // the one-building home
    }
  }

  private static LAST_KEY = 'sw.home.lastBuilding';

  /** The entry view, once, when the site model first exists (installation default + the user's own; a building scope = no selector). */
  private ensureLevel(site: { shown: SiteBuilding[] } | null) {
    if (!site) {
      this.level = SITE_LEVEL;
      return;
    }
    if (this.levelReady) {
      if (this.level !== SITE_LEVEL && !site.shown.some((b) => b.id === this.level)) this.level = SITE_LEVEL; // hidden / gone
      return;
    }
    this.levelReady = true;
    let last: string | null = null;
    try {
      last = localStorage.getItem(DevicesBuilding.LAST_KEY);
    } catch {
      last = null;
    }
    const demoLevel = !isApi() ? new URLSearchParams(location.search).get('mblevel') : null;
    this.level = demoLevel ?? entryLevel({ site: this.screen.site_entry, siteBuilding: this.screen.site_entry_building, personal: this.screenPersonal, last, buildings: site.shown.map((b) => b.id) });
  }

  /** A building card / tree row / switch / cross-section cell: the building view (on one of OUR floors when given), or the site. */
  private goLevel(level: string, ourFloor?: string) {
    this.level = level;
    this.selected = 'all';
    this.treeMore = false;
    if (level !== SITE_LEVEL) {
      try {
        localStorage.setItem(DevicesBuilding.LAST_KEY, level);
      } catch {
        /* private mode: the last building is not remembered */
      }
      if (ourFloor) {
        const b = this.site()?.model.buildings.find((x) => x.id === level);
        const area = b?.floors.find((f) => f.id === ourFloor)?.areas[0];
        if (area?.floor_id) this.selected = area.floor_id; // the platform floor that carries it
      }
    }
  }

  private onSiteGo = (e: CustomEvent<SiteGo>) => this.goLevel(e.detail.building, e.detail.floor);

  private get siteOff(): HomeSiteOff | null {
    return this.renderRoot.querySelector('home-site-off');
  }

  private offBuildings(shown: SiteBuilding[]): SiteOffBuilding[] {
    const t = this.tree;
    return shown.map((b) => ({ id: b.id, name: b.name, shared: b.shared, targets: t ? bulkTargets(t, b) : [], lightsOn: b.counts.lights_on, activeOn: activeOff(b.counts) }));
  }

  /** "כבה הכל" / "כבה תאורה" on a multi-building site: one building (named), or at the site level the dialog with the buildings checked. */
  private openSiteOff(kind: BulkKind, building: string = this.level) {
    const site = this.site();
    if (!site) return;
    if (!this.siteOff?.show) {
      // CR-HOME-LAZY-2440: pressed before the dialog's chunk landed (it starts with the site's first render) - open it once it is back
      void whenScreen('home-site-off')
        .then(() => this.updateComplete)
        .then(() => {
          if (this.siteOff?.show) this.openSiteOff(kind, building);
        });
      return;
    }
    const all = this.offBuildings(site.shown);
    if (building !== SITE_LEVEL) {
      const one = all.filter((b) => b.id === building);
      this.siteOff?.show({ kind, buildings: one, checked: { [building]: true }, single: true });
      return;
    }
    this.siteOff?.show({ kind, buildings: all, checked: offSelection(site.shown, this.screen.site_off_shared === 'include'), single: false });
  }

  /** The bar of a multi-building site: where we are ("אתר › בניין א"), the building switch, and the level's off actions. */
  private renderSiteBar(site: { model: SiteModel; shown: SiteBuilding[] }, t: DeviceTree, showOff: boolean) {
    const here = site.shown.find((b) => b.id === this.level) ?? null;
    const canOff = (this.bulkAllowed || !isApi()) && site.shown.some((b) => this.tree && bulkTargets(this.tree, b).length);
    return html`<div class="site-bar" data-site-bar data-site-level=${this.level}>
      <nav class="crumbs" aria-label=${tr('מיקום')}>
        ${here
          ? html`<button type="button" class="crumb" data-site-crumb="site" @click=${() => this.goLevel(SITE_LEVEL)}>${tr('אתר')}</button><span class="sep" aria-hidden="true">‹</span><span class="crumb here" aria-current="page">${bidi(here.name)}</span>`
          : html`<span class="crumb here" aria-current="page">${tr('אתר')}${site.model.siteName ? html`<span class="sitename"> · ${bidi(site.model.siteName)}</span>` : nothing}</span>`}
      </nav>
      <mapping-health-chip></mapping-health-chip>
      <span class="bswitch" role="group" aria-label=${tr('בניינים')} data-site-switch>
        <button type="button" data-site-switch-btn=${SITE_LEVEL} aria-pressed=${String(!here)} @click=${() => this.goLevel(SITE_LEVEL)}><sw-icon name="building" size=${14}></sw-icon>${tr('כל האתר')}</button>
        ${site.shown.map((b) => html`<button type="button" class=${classMap({ shared: b.shared })} data-site-switch-btn=${b.id} aria-pressed=${String(here?.id === b.id)} @click=${() => this.goLevel(b.id)}>
          ${b.shared ? html`<sw-icon name="sparkle" size=${13}></sw-icon>` : nothing}${bidi(b.name)}${b.alerts.length ? html`<span class="dot" aria-label=${tr('התראה')}></span>` : nothing}</button>`)}
      </span>
      ${canOff && showOff
        ? html`<span class="site-off">
            ${here
              ? html`<sw-button size="sm" icon="light" data-site-off-kind="lights_off" ?disabled=${this.bulkIdle === 'disabled' && !(t.building.lights_on > 0)} @click=${() => this.openSiteOff('lights_off')}>${tr('כבה תאורה')}</sw-button>
                  <sw-button size="sm" variant="danger" icon="bolt" data-site-off-kind="all_off" @click=${() => this.openSiteOff('all_off')}>${tr('כבה הכל ב{name}', { name: here.name })}</sw-button>`
              : html`<sw-button size="sm" variant="danger" icon="bolt" data-site-off-kind="all_off" data-site-off-site @click=${() => this.openSiteOff('all_off', SITE_LEVEL)}>${tr('כבה הכל באתר…')}</sw-button>`}
          </span>`
        : nothing}
    </div>`;
  }

  /** The options this viewer sees: the editor's draft while editing, else the installation's with his own laid over them. */
  private get screen(): HomeScreenOptions {
    if (this.lay.editing && this.screenDraft) return this.screenDraft.screen;
    return effectiveScreen(this.screenSite, this.screenPersonal);
  }

  /** No connection: the server cannot be read, or Home Assistant is disconnected (the values on screen are the last ones, grey). */
  private get offline(): boolean {
    if (!isApi()) return this.demoState === 'offline';
    return this.treeFailed || this.sync?.connected === false;
  }

  /** FLOOR-SUBAREAS-2850: the editor starts from the tiles as they are drawn just before it opens, so a divided floor is drawn whole for that one draw. */
  @state() private wholeFloors = false;

  /** CR-007 6b: the building screen's layout (one per installation: floor cards and area tiles; system.configure edits). */
  private lay = new DevicesLayoutController(this, {
    scope: 'building',
    id: () => 'main',
    screenName: () => (this.layout === 'cards' ? tr('מסך המבנה ‹ כרטיסי קומה') : tr('מסך המבנה ‹ אריחי אזורים')),
    measure: () => {
      const grids = this.measureGrids();
      this.wholeFloors = false;
      return grids;
    },
    defaultH: (key) => (key.startsWith('floor:') ? 30 : 14),
    label: (key) => this.layLabel(key),
    compact: () => this.prefs.density === 'compact',
    onEnter: () => {
      this.selected = 'all';
      this.wholeFloors = true;
      this.beginHomeEdit();
    },
    barExtra: () => html`${this.renderInfoChoice()}${renderDrawerToggle(this.drawerOpen, () => this.setDrawer(!this.drawerOpen, true))}`,
    extras: {
      dirty: () => this.homeDirty,
      save: () => this.saveHome(),
      discard: () => {
        this.homeDraft = null;
        this.screenDraft = null;
      },
    },
  });

  private layLabel(key: string): string {
    const id = key.slice(key.indexOf(':') + 1);
    if (id === 'unassigned') return tr('ללא שיוך');
    const t = this.tree;
    if (key.startsWith('floor:')) return t?.floors.find((f) => f.floor_id === id)?.name ?? id;
    return areaById(t, id)?.name ?? id;
  }

  private measureGrids(): MeasuredGrid[] {
    return [...this.renderRoot.querySelectorAll<HTMLElement>('[data-lay-grid]')].map((el) => ({
      el,
      items: [...el.querySelectorAll<HTMLElement>(':scope > [data-lay-key]')].map((c) => ({ key: c.dataset.layKey!, el: c })),
    }));
  }

  /** The grids this render draws (a narrowed floor selection is never laid out: it shows one card). */
  private layGrids(t: DeviceTree): LayoutGrid[] {
    const loose = !!t.unassigned.counts.entities || !t.scoped;
    if (this.layout === 'cards') {
      if (this.selected !== 'all' && !this.lay.editing) return [];
      return [{ id: 'fcards', keys: [...t.floors.map((f) => `floor:${f.floor_id}`), ...(loose ? ['floor:unassigned'] : [])] }];
    }
    const tilesLoose = loose && tilesUnassignedShown(this.screen.tree_unassigned, this.lay.editing); // OWNER-R12-2341: a hidden section is not laid out
    return [...t.floors.map((f) => ({ id: `areas:${f.floor_id}`, keys: f.areas.map((a) => `area:${a.area_id}`) })), ...(tilesLoose ? [{ id: 'areas:unassigned', keys: ['area:unassigned'] }] : [])];
  }

  private gridAttrs(id: string) {
    return { on: this.lay.gridOn(id), cols: this.lay.gridCols(id), phone: this.lay.phonePreview(id) };
  }

  private setLayout(l: BuildingLayout) {
    this.layout = l;
    this.layoutChosen = true;
    writeLayout(l);
    notifyScreenViews();
  }

  /** The count pills a tile / row / floor shows (the sensors count hides with devices.show_sensors = false). */
  private pillsShown(c: DeviceCounts): CountPill[] {
    const all = pillsOf(c);
    return this.prefs.showSensors ? all : all.filter((p) => p.key !== 'sensors');
  }

  /** Release 0.1.149: the installation's choice of what shows next to an area's name and in a floor's header, with the user's own
   * (screen.personalize) laid over it. */
  private get rows() {
    return effectiveRows(this.prefs.areaRow, this.prefs.floorRow, this.personalRow);
  }

  /** The floor header's chips in the floor row's order: pills of the kinds the row lists (cameras are a pill of their own). */
  private floorPills(c: DeviceCounts): CountPill[] {
    const all = new Map(pillsOf(c).map((p) => [p.key as string, p]));
    return floorKinds(c, this.rows.floor.items, this.prefs.showSensors).map((k) => all.get(k)).filter((p): p is CountPill => !!p);
  }

  private hasFloorItem(k: FloorItem): boolean {
    return this.rows.floor.items.includes(k);
  }

  /** CR-007 slice 3: a bulk action may be offered at all (the permission somewhere; the tree's can_bulk says where). */
  private get bulkAllowed(): boolean {
    return isApi() && canAnywhere('devices.control_bulk');
  }

  /** RENAME-PLACES-2860: another name for a floor, a sub-area or a room; offered only where the server says so (`can_rename`). */
  private async askName(kind: PlaceKind, id: string) {
    const floor = kind === 'sub_area' ? this.tree?.floors.find((f) => f.sub_areas?.some((s) => s.sub_area_id === id)) : undefined;
    const name = floor?.sub_areas?.find((s) => s.sub_area_id === id)?.name;
    await whenScreen('place-rename');
    await this.renderRoot.querySelector<PlaceRename>('place-rename')?.show?.({ kind, id, name, floor: floor?.name });
  }
  private onRename = (e: CustomEvent<{ kind: PlaceKind; id: string }>) => {
    e.stopPropagation();
    void this.askName(e.detail.kind, e.detail.id);
  };

  private get dialog(): DevicesBulkDialog | null {
    return this.renderRoot.querySelector('devices-bulk-dialog');
  }

  private onBulkRequest = (e: CustomEvent<BulkRequest>) => {
    e.stopPropagation();
    void this.dialog?.show(e.detail);
  };

  private building(kind: BulkKind) {
    // MULTIBUILDING-HOME-2330: on a multi-building site the building-wide server scope (= every building) is never used from here
    if (this.site()) {
      this.openSiteOff(kind);
      return;
    }
    void this.dialog?.show({ scope: 'building', id: '*', name: tr('המבנה'), kind });
  }

  /** A scope's display name from the tree (the panel shows the server's own name once it loads). */
  private scopeName(scope: ItemsScope, id: string): string {
    if (scope === 'building') return tr('המבנה');
    if (id === 'unassigned') return tr('ללא שיוך');
    const t = this.tree;
    if (scope === 'floor') return t?.floors.find((f) => f.floor_id === id)?.name ?? '';
    return areaById(t, id)?.name ?? '';
  }

  /** Owner 2026-09-29: a summary tile / floor chip opens the tiles' panel for its kind over its scope - written to the
   * address (replaceRoute, no history entry), which the route listener turns into `panel`. */
  private openPanel(kind: TileKind, scope: ItemsScope = 'building', id = '') {
    if (this.lay.editing) return; // the layout editor owns the screen
    this.panel = { kind, scope, id, name: this.scopeName(scope, id), filter: 'all' };
    // review M1: a history entry of its own, so the browser's / the phone's Back closes the panel, not the screen
    pushRoute('/devices/building', panelParams(kind, scope, id, 'all'));
    this.pushedPanel = true;
  }

  private closePanel = () => {
    const was = this.panel;
    this.panel = null;
    if (this.pushedPanel) {
      this.pushedPanel = false;
      history.back(); // the entry this screen pushed; the route listener sees the address without the panel
    } else if (was && panelFromParams(parseRoute().params)?.kind === was.kind) replaceRoute('/devices/building'); // a deep link: no entry of ours - but never over an address that already moved on
  };

  /** Re-review M3: the panel leaves for another screen - the panel's own entry is REPLACED by the target, so no Back
   * is queued behind the navigation. */
  private onPanelNavigate = (e: CustomEvent<{ path: string; params?: URLSearchParams }>) => {
    this.panel = null;
    this.pushedPanel = false;
    replaceRoute(e.detail.path, e.detail.params);
  };

  private onPanelFilter = (e: CustomEvent<ItemsFilter>) => {
    const p = this.panel;
    if (!p) return;
    this.panel = { ...p, filter: e.detail };
    replaceRoute('/devices/building', panelParams(p.kind, p.scope, p.id, e.detail));
  };

  private isOpen(kind: TileKind, scope: ItemsScope = 'building', id = ''): boolean {
    const p = this.panel;
    return !!p && p.kind === kind && p.scope === scope && (scope === 'building' || p.id === id);
  }

  // ---------------------------------------------------------------------------------- home settings (owner notes 2026-09-30, home redesign)

  /** Edit mode's own edits (title, direction, widgets, floor order) differ from what the session started with. */
  private get homeDirty(): boolean {
    const screenDirty = !!this.screenDraft && !!this.screenBase && Object.keys(screenFormBody(this.screenBase, this.screenDraft)).length > 0;
    return screenDirty || (!!this.homeDraft && JSON.stringify(this.homeDraft) !== JSON.stringify(this.homeBase));
  }

  /** The layout editor opened: the draft starts from the saved settings, with the floor order as the screen shows it now. */
  private beginHomeEdit() {
    const order = this.tree ? this.tree.floors.map((f) => f.floor_id) : this.homeSaved.floorOrder;
    this.homeBase = { ...this.homeSaved, floorOrder: order };
    this.homeDraft = jsonClone(this.homeBase);
    // HOME-295: the display options are edited here too (the summary tiles, the quick actions per area, ...)
    this.screenBase = { screen: this.screenSite, info: this.infoStyle, view: this.prefs.defaultView === 'tiles' ? 'tiles' : 'cards' };
    this.screenDraft = jsonClone(this.screenBase);
    this.candidates = null;
    this.candidatesError = '';
    this.openWidget = '';
    // HOME-EDIT-DRAWER-2351: every session starts with the drawer open on the screen tab, focus inside it
    this.drawerOpen = true;
    this.drawerTab = 'home';
    this.drawerSel = null;
    this.drawerFocus = true;
    getHomeCandidates().then(
      (c) => (this.candidates = c),
      (err) => (this.candidatesError = describeError(err)),
    );
  }

  private onDraft = (e: CustomEvent<HomeSettings>) => {
    if (this.homeDraft) this.homeDraft = e.detail;
  };

  /** "שמור" in edit mode: the changed keys go to PATCH /settings (system.configure, audited); the tree is refetched so the
   * order and the widgets are the server's. A floor order equal to the one the session started with is not written. */
  private async saveHome(): Promise<void> {
    // HOME-295: the display options first (their own keys; system.configure, audited)
    const sd = this.screenDraft;
    const sb = this.screenBase;
    if (sd && sb) {
      const body = screenFormBody(sb, sd);
      if (Object.keys(body).length) {
        await patch('settings', body);
        invalidateSettings();
        this.screenSite = sd.screen;
        this.infoStyle = sd.info;
        this.prefs = { ...this.prefs, defaultView: sd.view };
        this.screenBase = jsonClone(sd) as HomeScreenForm;
      }
    }
    const d = this.homeDraft;
    if (!d) return;
    const orderChanged = JSON.stringify(d.floorOrder) !== JSON.stringify(this.homeBase.floorOrder);
    const to: HomeSettings = { ...d, title: d.title.trim(), floorOrder: orderChanged ? d.floorOrder : this.homeSaved.floorOrder };
    this.homeSaved = await saveHomeSettings(this.homeSaved, to);
    this.homeBase = { ...this.homeSaved, floorOrder: d.floorOrder };
    this.homeDraft = jsonClone(this.homeBase);
    await this.load();
  }

  /** "אפס ווידג׳טים לברירת מחדל": the draft's widgets back to the built-in default with the catalogue's suggestions (saved with "שמור"). */
  private onHomeReset = () => {
    if (this.homeDraft) this.homeDraft = { ...this.homeDraft, direction: 'a', side: 'end', config: suggestConfig(this.candidates) };
  };

  /** What the home block shows: the server's (which already carries the caller's personal override), or - while editing - the
   * draft's direction and widgets with the entities' data previewed from the candidate list. */
  private homeOf(t: DeviceTree): HomeView {
    // P6 item 4: the invented demo home (weather, Shabbat times, alarm) is for the static demo only; against a server without a
    // home block the widgets show their own empty / unavailable states instead of fake data
    const v = homeViewOf(t.home) ?? (isApi() ? homeViewOf({ ...demoHome(), config: {}, data: {} }) : homeViewOf(demoHome()))!;
    const d = this.homeDraft;
    if (!d || !this.lay.editing) return v;
    return { ...v, direction: d.direction, side: d.side, config: d.config, data: previewData(d.config, v.data, this.candidates) };
  }

  /** Which of the two quick actions this user may run (devices.control_bulk on the whole building), and the numbers under them. */
  private quickInfo(t: DeviceTree): QuickInfo {
    // MULTIBUILDING-HOME-2330: on a multi-building site the quick actions run per building (floor / area requests), allowed when the
    // caller may act on any of them; the numbers are the level's (t is already scoped)
    const site = this.site();
    const ok = site ? this.bulkAllowed && site.shown.some((b) => !!this.tree && bulkTargets(this.tree, b).length > 0) : this.bulkAllowed && t.can_bulk === true;
    return { allowed: { lights_off: ok, all_off: ok }, lightsOn: t.building.lights_on, switchesOn: t.building.switches_on };
  }

  /** The widget cards this render draws (edit mode adds the ghosts that say why a widget is not shown). */
  private widgetItems(t: DeviceTree, h: HomeView): WidgetItem[] {
    return resolveWidgets(h.config, h.direction, h.data, { editing: this.lay.editing, quickAllowed: this.quickInfo(t).allowed, phone: this.isPhone, mediaAvailable: this.mediaScreens === null ? undefined : this.mediaScreens > 0,
      elevatorsAvailable: !!this.elevators?.length, temperatureAvailable: this.tempWidget && this.tempUnits.length > 0,
      generatorsAvailable: generatorsAvailable(this.generators), doorsAvailable: doorsWidgetAvailable(this.doorsData, doorWindowsTabOn()),
      noticesAvailable: (this.lay.editing ? noticesWidgetOffered : noticesWidgetAvailable)(this.noticesData, noticesModuleOn()), presenceAvailable: this.presenceOffered(),
      xsectionAvailable: this.xsOffered() });
  }

  /** CR-015: whether the home's media widget has anything to show - the approved screens of this user (the same question the widget
   * asks for itself); a failure or a missing permission leaves it to the widget. */
  private async loadMediaScreens() {
    if (isApi() && !canAnywhere('media.read')) {
      this.mediaScreens = 0;
      return;
    }
    try {
      if (!(await media().status()).enabled) {
        this.mediaScreens = 0;
        return;
      }
      this.mediaScreens = (await media().list()).devices.filter((d) => d.kind === 'screen').length;
    } catch {
      this.mediaScreens = null;
    }
  }

  /** CR-INFRA-ELEVATORS: the elevators for the home widget (2.8.0: the widget replaces the 2.7.x KPI-row tiles, owner feedback) - read once,
   * then every 30 s only while at least one exists (an installation without elevators asks once and never again; a failure shows nothing). */
  private async loadElevators(): Promise<boolean> {
    const r = await refreshElevatorsVisibility();
    // UXREST2-295: a failed read keeps what was shown and marks the widget failed (a first read that fails stays "no widget": nothing is known to exist)
    this.setWidgetFailed('elevators', !r && elevatorsAccess().view && !!this.elevators?.length);
    this.elevators = r ? r.elevators : (this.elevators ?? []);
    this.elevatorsStale = r?.stale ?? false;
    return this.noteRead('elevators', !!r || !elevatorsAccess().view);
  }

  /** HOMELIVE-295: a failed first read keeps the source polled; a good read clears that. Returns `ok` for the controller. */
  private noteRead(id: string, ok: boolean): boolean {
    if (ok) this.firstReadFailed.delete(id);
    else this.firstReadFailed.add(id);
    return ok;
  }

  /** CR-INFRA-TEMPERATURE phase 3 (idea 12): the units for the home widget - read once, then every 30 s only while at least one exists and the
   * installation offers the widget (an installation without units asks once and never again; a failure shows nothing). */
  private async loadTemperature(): Promise<boolean> {
    const r = await refreshTemperatureVisibility();
    this.setWidgetFailed('temperature', !r && temperatureAccess().view && this.tempUnits.length > 0);
    if (r || !this.tempUnits.length) {
      this.tempUnits = r?.units ?? [];
      this.tempWidget = r?.home_widget !== false;
    }
    this.tempStale = r?.stale ?? false;
    return this.noteRead('temperature', !!r || !temperatureAccess().view);
  }

  /** GENWIDGET 2.9.3: the generators for the home widget - read once, then every 30 s only while at least one exists (an installation without
   * a generator, or a viewer without generator.view, asks once and never again; a failure shows nothing). */
  private async loadGenerators(): Promise<boolean> {
    const g = await loadHomeGeneratorsChecked();
    this.setWidgetFailed('generators', g === null && this.generators.length > 0);
    if (g !== null) this.generators = g;
    return this.noteRead('generators', g !== null);
  }

  /** HOMELIVE-295: wire the sources (once per connect). The widgets poll every 30 s; the tree is pushed by the socket, so its poll is a slow
   * fallback (5 min) that tightens to 60 s while the socket is down. */
  private setupLive() {
    const poll = (id: string, run: () => Promise<boolean>, enabled: () => boolean, silent: () => boolean) => this.live.add({ id, run, pollMs: 30_000, enabled, silent });
    poll('elevators', () => this.loadElevators(), () => elevatorsAccess().view && (!!this.elevators?.length || this.firstReadFailed.has('elevators')), () => !this.elevators?.length);
    poll('temperature', () => this.loadTemperature(), () => temperatureAccess().view && ((this.tempUnits.length > 0 && this.tempWidget) || this.firstReadFailed.has('temperature')), () => !this.tempUnits.length);
    poll('generators', () => this.loadGenerators(), () => generatorsAvailable(this.generators) || this.firstReadFailed.has('generators'), () => !generatorsAvailable(this.generators));
    poll('doors', () => this.loadDoors(), () => doorsWidgetAvailable(this.doorsData, doorWindowsTabOn()) || (doorWindowsTabOn() && this.firstReadFailed.has('doors')), () => !doorsWidgetAvailable(this.doorsData, doorWindowsTabOn()));
    poll('notices', () => this.loadNotices(), () => noticesWidgetOffered(this.noticesData, noticesModuleOn()) || (noticesModuleOn() && this.firstReadFailed.has('notices')), () => !noticesWidgetOffered(this.noticesData, noticesModuleOn()));
    poll('presence', () => this.loadPresence(), () => this.presenceMayRead(), () => !this.presenceOffered());
    this.live.add({ id: 'tree', run: () => this.reloadTree(), pollMs: () => (haPushLive() ? 300_000 : 60_000), enabled: () => isApi() && !this.forbidden && !this.lay.editing });
    this.live.onChange(() => this.requestUpdate());
    this.live.start();
  }

  private async reloadTree(): Promise<boolean> {
    await this.load();
    this.live.markRead('tree', !this.treeFailed);
    return !this.treeFailed;
  }

  /** HOMELIVE-295: the data on screen is not current (a read failed, or a source that should poll has not read for far longer than its period). */
  private isStale(): boolean {
    if (this.treeFailed || this.live.failing()) return true;
    const old = (id: string, ms: number) => {
      const a = this.live.ageOf(id);
      return Number.isFinite(a) && a > ms;
    };
    return old('tree', 600_000) || old('elevators', 150_000) || old('temperature', 150_000) || old('generators', 150_000) || old('doors', 150_000) || old('notices', 150_000);
  }

  /** DOORWIN2-295: the doors widget - read once (nothing at all while the doors tab is off), then every 30 s only while it is offered
   * (HOMELIVE-295: the poll is the live controller's 'doors' source, set up in setupLive). */
  private async loadDoors(): Promise<boolean> {
    const d = await loadHomeDoorsChecked();
    this.setWidgetFailed('doors', d === null && doorsWidgetAvailable(this.doorsData, doorWindowsTabOn()));
    if (d !== null) this.doorsData = d;
    return this.noteRead('doors', d !== null);
  }

  /** NOTICEPAGE-295: the notices widget - read once (nothing at all while the module is off), then every 30 s only while it is offered. */
  private async loadNotices(): Promise<boolean> {
    const d = await loadHomeNoticesChecked();
    this.setWidgetFailed('notices', d === null && noticesModuleOn());
    if (d !== null) this.noticesData = d;
    return this.noteRead('notices', d !== null);
  }

  /** PRESENCE-2280: the caller holds presence.building.view (without it nothing is asked at all). */
  private presenceMayRead(): boolean {
    return isApi() && canAnywhere('presence.building.view');
  }

  /** PRESENCE-2280: the presence widget exists only for a permitted caller while the server reports an enabled, configured module shown as a card. */
  private presenceOffered(): boolean {
    return this.presenceMayRead() && presenceWidgetAvailable(this.presenceSnap);
  }

  /** PRESENCE-2280: the presence widget - read every 30 s while permitted; a failed read keeps the last answer (nothing is invented),
   * FIX-FE3-2571 (FE3-16): but not for ever - after STALE_FAILS failed reads in a row the old count is no longer shown as current. */
  private async loadPresence(): Promise<boolean> {
    if (!this.presenceMayRead()) return true;
    let read: { ok: true; snap: BuildingSnapshot } | { ok: false };
    try {
      read = { ok: true, snap: await getBuildingPresence() };
    } catch {
      read = { ok: false };
    }
    const next = presenceAfterRead({ snap: this.presenceSnap, fails: this.presenceFails }, read);
    this.presenceSnap = next.snap;
    this.presenceFails = next.fails;
    return read.ok;
  }

  /** UXREST2-295: the home widgets whose own read failed (home-widgets draws a failure panel with a retry in each one's slot). */
  @state() private failedWidgets: WidgetId[] = [];
  private setWidgetFailed(id: WidgetId, failed: boolean) {
    const has = this.failedWidgets.includes(id);
    if (failed && !has) this.failedWidgets = [...this.failedWidgets, id];
    else if (!failed && has) this.failedWidgets = this.failedWidgets.filter((x) => x !== id);
  }

  private onWidgetRetry = (e: CustomEvent<{ id: WidgetId }>) => {
    if (e.detail.id === 'elevators' || e.detail.id === 'temperature' || e.detail.id === 'generators' || e.detail.id === 'doors' || e.detail.id === 'notices') this.live.refreshOne(e.detail.id);
  };

  /** A phone (under 600 px): the widgets have their own presentation there - layout, size and on / off (home redesign). */
  private get isPhone(): boolean {
    return window.innerWidth <= PHONE_MAX_WIDTH;
  }

  /** FIX2232A-295 (setting home.screen.phone_floors = all): a phone shows every floor stacked down the page - no floor switch, no tree button. */
  private get phoneAll(): boolean {
    return this.isPhone && !this.lay.editing && this.screen.phone_floors === 'all';
  }

  /** Where the widgets sit: a phone gets the presentation chosen for it (a snap row, one under the other, two per row), a tablet
   * the band (direction b has no room for its column), a desktop the direction's own place. */
  private widgetLayout(direction: Direction, config: HomeSettings['config']): 'hero' | 'side' | 'row' | 'snap' | 'stack' | 'two' {
    const w = window.innerWidth;
    if (this.isPhone) return config.phone_layout;
    if (w < FIT_MIN_WIDTH) return 'hero';
    return direction === 'a' ? 'hero' : direction === 'b' ? 'side' : 'row';
  }

  private renderWidgets(t: DeviceTree, h: HomeView, items: WidgetItem[], layout: 'hero' | 'side' | 'row' | 'snap' | 'stack' | 'two') {
    if (!items.length) return nothing;
    // MULTIBUILDING-HOME-2330 (owner answer 7): inside a building the elevators are that building's (by their area) and the alarm card
    // reads the building's own panel state when it has one; clock / weather / Shabbat stay the whole site's
    const areas = this.scopeAreas;
    const elevators = areas ? (this.elevators ?? []).filter((e) => e.area_id !== null && areas.has(e.area_id)) : this.elevators ?? [];
    const data = areas && t.building.alarm && h.data.alarm ? { ...h.data, alarm: { ...h.data.alarm, state: t.building.alarm } } : h.data;
    return html`<home-widgets layout=${layout} ?quick-hidden=${!this.lay.editing && this.screen.quick_card === 'hide'} .items=${items} .config=${h.config} .data=${data} .quick=${this.quickInfo(t)} .zone=${h.time_zone} ?editing=${this.lay.editing} data-fit=${this.fit} ?data-fold=${this.fitFold && layout === 'side'} ?data-squeeze=${this.fitSqueeze && layout === 'hero'} ?alarmLink=${canAnywhere('alarm.view')} .scopeTag=${this.kpiTag}
      .elevators=${elevators} ?elevatorsStale=${this.elevatorsStale} .temperatureUnits=${this.tempUnits} ?temperatureStale=${this.tempStale} .generators=${this.generators} .doors=${this.doorsData} .notices=${this.noticesData} .presence=${this.presenceOffered() ? this.presenceSnap : null} .failed=${this.failedWidgets}
      .xsMini=${items.some((i) => i.id === 'xsection' && i.avail === 'ok') ? this.xsMiniModel(items.find((i) => i.id === 'xsection')!.size) : null} .xsLightsOk=${this.xsLightsOk}
      @home-xs-floor=${(e: CustomEvent<{ id: string }>) => navigate(`/explore/floors/${encodeURIComponent(e.detail.id)}`)} @home-xs-all=${this.onXsAll} @home-xs-lights=${this.onXsLights}
      @home-widget-retry=${this.onWidgetRetry} @home-widget-size=${this.onWidgetSize} @home-widget-toggle=${this.onWidgetToggle} @home-widget-move=${this.onWidgetMove} @home-widget-edit=${this.onWidgetEdit} @home-quick=${this.onQuick}></home-widgets>`;
  }

  /** XS-MINI-WIDGET-2351: may the viewer read the devices (the static demo always)? Without it nothing is read and the widget is absent. */
  private xsMayRead(): boolean {
    return !isApi() || canAnywhere('devices.read');
  }

  /** The buildings the widget may draw: the multi-building site's own read, else the widget's (read on demand). */
  private xsBuildings(): (Building & { floors?: CatalogFloor[] })[] | null {
    return (this.multiOn && this.siteSrc ? this.siteSrc.buildings : null) ?? this.xsCat?.buildings ?? null;
  }

  /** The widget is offered (a ghost / the switch in the editor, or drawn when on): the viewer may read the devices and a building has floors.
   * The catalogue is read the first time the widget is switched on or the editor opens - a home that never shows it never asks. */
  private xsOffered(): boolean {
    if (!this.xsMayRead()) return false; // (the catalogue read starts in willUpdate - CR-G1-HOME-AREA-2440, 06:RENDER-1)
    const b = this.xsBuildings();
    return !!b && miniBuilding(b) !== null;
  }

  private async loadXsCatalog() {
    this.xsCatAsked = true;
    try {
      const [cat, links] = await Promise.all([loadCatalogTree(), isApi() ? getHomeLinks().catch(() => null) : Promise.resolve(null)]);
      this.xsCat = { buildings: cat.sites.flatMap((s) => s.buildings ?? []), links };
    } catch {
      this.xsCat = { buildings: [], links: null }; // the widget stays absent; the next visit of the screen asks again
    }
  }

  /** The building the widget draws: the level's on a multi-building site (the first one shown at the site level), else the first with floors. */
  private xsBuilding() {
    const all = this.xsBuildings();
    if (!all) return null;
    const site = this.site();
    if (site) {
      const shown = all.filter((b) => site.shown.some((s) => s.id === b.id));
      return miniBuilding(shown, this.level === SITE_LEVEL ? MINI_SITE_LEVEL : this.level);
    }
    return miniBuilding(all);
  }

  /** The last model and what it was built from (the matching runs once per tree / building / option change, not on every render). */
  private xsMemo: { key: unknown[]; out: MiniModel } | null = null;

  private xsMiniModel(size: 's' | 'm' | 'l'): MiniModel | null {
    const b = this.xsBuilding();
    if (!b) return null;
    const o = xsOptions();
    const links = (this.multiOn && this.siteSrc ? this.siteSrc.links : null) ?? this.xsCat?.links ?? null;
    const fire = o.fire_ui ? fireReport() : null;
    const key = [b, this.tree, links, o, size, fire?.floors ?? null, !!this.site()];
    if (this.xsMemo && this.xsMemo.key.every((k, i) => k === key[i])) return this.xsMemo.out;
    const floors = b.floors ?? [];
    const signals = isApi() ? undefined : demoSignals([...floors].sort((x, y) => y.level - x.level || y.sort_order - x.sort_order));
    const out = miniModel({ building: b, tree: this.tree, ctx: { links, singleBuilding: !this.site() }, opts: o, size, fire: fire?.floors ?? null, signals });
    this.xsMemo = { key, out };
    return out;
  }

  /** The lights chip opens the floor lights popup (SWITCH-LIGHT-DIMMER-2331): devices.read and a target; the static demo shows its own rows. */
  private xsLightsOk = (f: MiniFloor): boolean => (!isApi() ? f.lights !== null : canAnywhere('devices.read') && f.lightsTarget);

  private onXsLights = (e: CustomEvent<{ id: string }>) => {
    const b = this.xsBuilding();
    const m = b ? this.xsMiniModel('l') : null;
    this.xsLightsOf = m?.signals.find((s) => s.id === e.detail.id) ?? null;
  };

  private onXsAll = () => {
    const b = this.xsBuilding();
    navigate(b ? `/explore/buildings/${encodeURIComponent(b.id)}` : '/explore/sites');
  };

  /** The floor lights popup of the widget: the same panel and target as the floors screen and the synoptic board. */
  private renderXsLights() {
    const f = this.xsLightsOf;
    const t = f && isApi() ? floorLightsTarget(f) : null;
    return html`<devices-tiles-panel kind="lights" data-floor-lights=${f?.id ?? ''} data-xs-mini-panel ?open=${!!f} pairedMaster
      scope=${t?.scope ?? 'building'} scopeId=${t?.scopeId ?? ''} scopeName=${f?.name ?? ''} .areaFilter=${t ? t.areaIds : null} switches=${xsOptions().syn_switches}
      headingText=${f ? xt('floorLightsTitle', { name: f.name }) : ''}
      @panel-close=${() => (this.xsLightsOf = null)} @panel-changed=${() => this.scheduleReload()}></devices-tiles-panel>`;
  }

  private onWidgetSize = (e: CustomEvent<{ id: WidgetId; size: 's' | 'm' | 'l' }>) => {
    const d = this.homeDraft;
    if (!d) return;
    const c = jsonClone(d.config);
    // on a phone the card's own controls edit the PHONE size, on a wider screen the direction's size
    if (this.isPhone) c[e.detail.id].phone_size = e.detail.size;
    else c[e.detail.id].sizes[d.direction] = e.detail.size;
    this.homeDraft = { ...d, config: c };
  };

  private onWidgetToggle = (e: CustomEvent<{ id: WidgetId }>) => {
    const d = this.homeDraft;
    if (!d) return;
    const c = jsonClone(d.config);
    const w = c[e.detail.id];
    if (this.isPhone) w.phone_on = !widgetOn(w, true); // hide / add on the phone only
    else w.on = !w.on;
    this.homeDraft = { ...d, config: c };
  };

  private onWidgetMove = (e: CustomEvent<{ id: WidgetId; to: number }>) => {
    const d = this.homeDraft;
    if (!d) return;
    // `to` is a place among the cards drawn now (edit mode draws all five, in the configured order)
    // HOMEINFO-295: in the thin-bar style the drawn cards are not all of the order: `to` is a place among the drawn ones
    const drawn = this.cardIds.length ? this.cardIds : d.config.order;
    this.homeDraft = { ...d, config: { ...d.config, order: moveAmong(d.config.order, drawn, e.detail.id, e.detail.to) } };
  };

  /** HOMEINFO-295: the layout editor's own choice between the thin row and the widget cards: saved at once for the installation
   * (home.info_style, system.configure) and applied to this screen immediately, so the edit view and the normal view always agree. */
  private renderInfoChoice() {
    return html`<span class="info-choice" data-home-info-style><span class="lbl">${pl('infoHeading')}</span>
      <span class="lay-seg" role="group" aria-label=${pl('infoHeading')}>
        ${INFO_CHOICES.map((s) => html`<button type="button" data-home-info-option=${s} aria-pressed=${String(this.effectiveInfo() === s)} ?disabled=${!this.infoCanEdit} @click=${() => this.chooseInfo(s)}>${s === 'bar' ? pl('infoBar') : pl('infoCards')}</button>`)}
      </span></span>`;
  }

  /** The info style in force now: the draft of the options form while editing (HOME-295), else the saved one; `auto` resolves by the view. */
  private effectiveInfo(): 'bar' | 'cards' {
    return infoStyleFor(this.lay.editing && this.screenDraft ? this.screenDraft.info : this.infoStyle, this.layout);
  }

  private chooseInfo(next: 'bar' | 'cards') {
    const before = this.infoStyle;
    if (!INFO_CHOICES.includes(next) || !this.infoCanEdit) return;
    this.infoStyle = next;
    // the options form (HOME-295) shares this value: keep its draft and base equal so the choice is saved here and is not a pending change there
    if (this.screenDraft) this.screenDraft = { ...this.screenDraft, info: next };
    if (this.screenBase) this.screenBase = { ...this.screenBase, info: next };
    if (!isApi()) return;
    void patch('settings', { 'home.info_style': next }).then(
      () => invalidateSettings(),
      (err) => {
        this.infoStyle = before;
        if (this.screenDraft) this.screenDraft = { ...this.screenDraft, info: before };
        if (this.screenBase) this.screenBase = { ...this.screenBase, info: before };
        this.error = describeError(err);
      },
    );
  }

  private onWidgetEdit = (e: CustomEvent<{ id: WidgetId }>) => {
    // HOME-EDIT-DRAWER-2351: the widget's row opens in the drawer (screen tab) and is brought into view inside the drawer's own
    // scroll - the page itself never moves
    this.openWidget = e.detail.id;
    this.drawerOpen = true;
    this.drawerTab = 'home';
    const id = e.detail.id;
    // CR-HOME-LAZY-2440: the panel is a chunk of its own - when this press is what opens the drawer first, wait until it is back in place
    void this.updateComplete.then(() => whenScreen('home-edit-panel')).then(() => this.updateComplete).then(() => requestAnimationFrame(() => {
      const panel = this.renderRoot.querySelector('home-edit-panel');
      const row = panel?.shadowRoot?.querySelector<HTMLElement>(`[data-home-wrow="${CSS.escape(id)}"]`) ?? panel;
      const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      row?.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' });
    }));
  };

  /** HOME-EDIT-DRAWER-2351: open / close the drawer. Closing hands focus back to the edit bar's "הגדרות המסך" key (when the close
   * came from inside the drawer); opening from the bar moves focus into the drawer. */
  private setDrawer(open: boolean, fromBar = false) {
    if (open === this.drawerOpen) return;
    this.drawerOpen = open;
    if (open) this.drawerFocus = true;
    else if (!fromBar) void this.updateComplete.then(() => this.renderRoot.querySelector<HTMLElement>('[data-home-drawer-toggle]')?.focus({ preventScroll: true }));
  }

  /** The drawer of edit mode: the screen tab (the home edit panel and the display options) and the card tab (the layout editor's
   * panel of the selected card), with save / cancel in its footer. */
  private renderEditDrawer(t: DeviceTree) {
    const sel = this.lay.tileCard ?? this.lay.selected;
    return renderHomeDrawer({
      open: this.drawerOpen,
      tab: this.drawerTab,
      cardSelected: !!sel,
      home: this.renderHomeEdit(t),
      card: this.lay.renderPanel(),
      dirty: this.lay.dirty,
      busy: this.lay.busy,
      onTab: (tab) => (this.drawerTab = tab),
      onClose: () => this.setDrawer(false),
      onSave: () => void this.lay.save(),
      onCancel: () => this.lay.cancel(),
    });
  }

  private onQuick = (e: CustomEvent<{ action: QuickAction }>) => {
    if (!this.lay.editing) this.building(e.detail.action);
  };

  /** Edit mode's screen tab in the drawer (HOME-EDIT-DRAWER-2351): the title, the direction, every widget, the floor order and the
   * display options. The panel is `flat` there (the drawer is its card). */
  private renderHomeEdit(t: DeviceTree) {
    const d = this.homeDraft;
    if (!d) return nothing;
    const names = new Map(t.floors.map((f) => [f.floor_id, f.name]));
    const floors = this.floorsOf(t).map((f) => ({ id: f.floor_id, name: names.get(f.floor_id) ?? f.floor_id }));
    const areas = this.floorsOf(t).flatMap((f) => f.areas.map((a) => ({ id: a.area_id, name: a.name, floor: f.name, counts: a.counts })));
    return html`<home-edit-panel flat ?busy=${this.lay.busy} .draft=${d} .candidates=${this.candidates} .candidatesError=${this.candidatesError} .baseData=${homeViewOf(t.home)?.data ?? NO_DATA} .floors=${floors} .open=${this.openWidget} .elevators=${this.elevators ?? []} .temperatureUnits=${this.tempWidget ? this.tempUnits : []} ?generators=${generatorsAvailable(this.generators)} ?doors=${doorsWidgetAvailable(this.doorsData, doorWindowsTabOn())} ?notices=${noticesWidgetOffered(this.noticesData, noticesModuleOn())} ?presence=${this.presenceOffered()} ?xsection=${this.xsOffered()}
      @home-draft=${this.onDraft} @home-reset=${this.onHomeReset} @home-edit-open=${(e: CustomEvent<{ id: WidgetId | '' }>) => (this.openWidget = e.detail.id)}></home-edit-panel>
      ${this.screenDraft
        ? html`<section class="hs-edit" data-home-screen-edit aria-label=${hs('heading')}><h3>${hs('heading')}</h3>
            <home-screen-options editable .value=${this.screenDraft} .areas=${areas} @hs-change=${(e: CustomEvent<HomeScreenForm>) => (this.screenDraft = e.detail)}></home-screen-options></section>`
        : nothing}`;
  }

  // ---------------------------------------------------------------------------------- edit by address, and the fit

  private get wantsEdit(): boolean {
    return parseRoute().params.get(EDIT_PARAM) === '1';
  }

  /** The address without `edit` (the URL stays clean once edit mode ends, or is refused). */
  private dropEditParam() {
    const r = parseRoute();
    const p = new URLSearchParams(r.params);
    p.delete(EDIT_PARAM);
    replaceRoute(r.path, p);
  }

  /** `#/devices/building?edit=1` opens the layout editor (the same permission as always - the server checks it again on
   * every write); the parameter goes when the session ends, or at once for a viewer who may not edit. */
  private syncEditFromRoute() {
    const want = this.wantsEdit;
    const editing = this.lay.editing;
    if (!want) this.editHandled = false;
    else if (!this.editHandled && this.tree && !this.forbidden && (this.lay.loaded || !isApi())) {
      this.editHandled = true;
      if (this.lay.canEdit && !phoneRestricted('layout_editor')) void this.lay.enter(); // (the phone option is a UX guard; the server checks the permission again)
      else this.dropEditParam();
    }
    if (this.wasEditing && !editing && want) this.dropEditParam();
    this.wasEditing = editing;
  }

  private fitKey = '';
  /** HOME-FIT-FOLLOWUPS-2550: the last measure's key parts a building switch leaves alone, and its level (see measureFit). */
  private fitRest = '';
  private fitLevel = '';
  /** HOME-FIT-FOLLOWUPS-2550: the level the last render was drawn for, and how many measures a building switch may still run before the
   * next paint (packNow). */
  private fitSyncLevel = '';
  private fitSync = 0;

  /** Owner notes 2026-09-30, item 7: on a desktop-width screen the whole screen should fit the viewport without a vertical
   * scroll (for the owner's site: 3 floors, 8 areas, ~150 devices). The tiles and rows are packed tighter one step at a
   * time while the page area still scrolls; the packing restarts from the loosest whenever the viewport, the view or the
   * building's shape changes. A phone (under FIT_MIN_WIDTH) scrolls as usual, and so does the layout editor. */
  private measureFit = () => {
    this.fitTimer = 0;
    const t = this.tree;
    if (!t || !this.isConnected) return;
    // UIJANK-293: while an overlay covers the page (the tiles' panel, any modal drawer locking the page area) the packing is FROZEN
    // at its level - it used to fall back to the loosest level the moment the panel opened, so the whole page behind it grew and
    // jumped down, and stepped back up again on closing. The page behind an overlay never re-flows.
    if (this.panel || isScrollLocked(document.documentElement)) return;
    const eligible = window.innerWidth >= FIT_MIN_WIDTH && !this.lay.editing;
    if (!eligible) {
      if (this.fit !== 0) this.fit = 0;
      if (this.fitFold) this.fitFold = false;
      if (this.fitSqueeze) this.fitSqueeze = false;
      return;
    }
    const h = this.homeOf(t);
    // HOME-FIT-FOLLOWUPS-2550: what a building switch leaves alone (`rest`) apart from what it changes (the level, the floor picked in
    // it, the widgets that follow the building)
    const rest = [window.innerWidth, window.innerHeight, this.layout, t.floors.length, t.floors.reduce((n, f) => n + f.areas.length, 0), h.direction, h.side, this.isPhone, h.config.phone_layout].join('|');
    const key = [rest, this.selected, this.sub, [...this.openSubs].join(' '), this.level, this.widgetItems(t, h).map((i) => `${i.id}${i.size}`).join(',')].join('|');
    const overflowing = () => {
      const sc = scrollParentOf(this);
      return !!sc && sc.scrollHeight - sc.clientHeight > 1;
    };
    // HOME-FIT-FOLLOWUPS-2550: a building switch on a multi-building site (the level changed, nothing of `rest` did) is a new key, and the
    // packing used to restart from its loosest step: the new building was drawn at fit 0 for a frame or two and the page overflowed by
    // 5-9 px before it stepped back (RELEASE-2540-TRAIN section 6, B; since v2.53.0). Now a building switch keeps the step the screen is
    // on (the key is taken as is): a new building that fits there stays, one that does not packs tighter from there by the usual steps - a
    // looser step cannot fit where this one does not, so restarting from it only drew the overflow (measured: building ג at fit 2, the
    // first read of the shared building, half drawn, said 9 px over, the restart drew it at fit 0 and it overflowed 5 px a frame later).
    // One comparison per measure, no new state that renders, no loop: the packing still only tightens per key.
    if (key !== this.fitKey && this.level !== this.fitLevel && rest === this.fitRest) {
      this.fitKey = key;
      this.fitRechecks = 0;
    }
    this.fitRest = rest;
    this.fitLevel = this.level;
    // HOME-SCROLL-FIX-2530: the fold restarts with the packing (a changed key)
    if (key !== this.fitKey && this.fitFold) this.fitFold = false;
    if (key !== this.fitKey && this.fitSqueeze) this.fitSqueeze = false; // HOME-SCROLL-2-2530: so does the squeeze
    if (key !== this.fitKey) this.fitRechecks = 0;
    // CR-G1-HOME-AREA-2440 (06:DUP-10): the step itself is shared with the area screen (a changed key restarts from 0, measured after that render)
    const step = fitStep(this.fit, key, this.fitKey, overflowing);
    this.fitKey = step.lastKey;
    if (step.fit !== this.fit) this.fit = step.fit;
    // HOME-SCROLL-FIX-2530: the tightest packing still scrolls and direction b's widget column is drawn - fold its cards (the column is
    // the part that reaches lowest there: five cards stacked beside floors that end much higher)
    else if (step.settled && step.fit === 2 && !this.fitFold && this.renderRoot.querySelector('[data-bgrid]') && overflowing()) this.fitFold = true;
    // HOME-SCROLL-2-2530: still scrolling after all that (b's fold first where its column is drawn) - the top bar and the floor tiles compress
    else if (step.settled && step.fit === 2 && !this.fitSqueeze && (this.fitFold || !this.renderRoot.querySelector('[data-bgrid]')) && overflowing()) this.fitSqueeze = true;
    if (step.settled) this.scheduleFitRecheck();
  };

  /** HOME-SCROLL-2-2530: what grows ABOVE the page body after the packing settled - the shell's setup hint, fetched after the screen drew
   * - lengthens the page area without resizing anything this screen watches, so the packing stayed where it settled and the page
   * scrolled (measured: 1366x768 tiles, 28 px, now and then). A settled packing is measured again a few times (FIT_RECHECK_MS, from
   * each new fit key); every step it takes is the usual one. */
  private scheduleFitRecheck() {
    if (this.fitRecheckTimer || this.fitRechecks >= FIT_RECHECK_MS.length) return;
    const ms = FIT_RECHECK_MS[this.fitRechecks++];
    this.fitRecheckTimer = window.setTimeout(() => {
      this.fitRecheckTimer = 0;
      if (!this.fitTimer) this.fitTimer = window.requestAnimationFrame(this.measureFit);
    }, ms);
  }

  /** The user's own home screen changed (החשבון שלי › המסך שלי): fetch the tree again, the server applies it. */
  private onPersonal = () => {
    void this.load();
    void loadPersonal().then((p) => {
      this.screenPersonal = p.screen ?? {};
    });
    void loadPersonalRow().then((p) => {
      this.personalRow = Object.keys(p).length ? p : null;
    });
  };

  /** CR-FE-NITS-2442 (06:RESIZE-1): a run of window resize events asks for one render per animation frame (was one request per event). */
  private resizeFrame = new FrameCoalescer(() => this.requestUpdate());
  private onResize = this.resizeFrame.schedule;

  private viewKey = '';
  private offView: (() => void) | null = null;

  /** CR-G1-HOME-AREA-2440 (06:RENDER-1): the site level this update draws and what follows from it (the counters' scope tag, the building the
   * tiles' panel acts in, the areas the elevators widget follows). Was computed inside render(), which also wrote the `level` state there. */
  private scope: { site: { model: SiteModel; shown: SiteBuilding[] } | null; inBuilding: SiteBuilding | null } = { site: null, inBuilding: null };

  private syncScope() {
    if (!this.tree || this.forbidden) return;
    const site = this.lay.editing ? null : this.site();
    this.ensureLevel(site);
    const inBuilding = site ? site.shown.find((b) => b.id === this.level) ?? null : null;
    this.scope = { site, inBuilding };
    this.kpiTag = site ? scopeTag(site.model, this.level) : '';
    this.ctlBuilding = controlBuilding(site, this.level);
    this.atSiteLevel = !!site && !inBuilding;
    this.scopeAreas = inBuilding ? inBuilding.areaIds : null;
  }

  protected willUpdate(changed: PropertyValues) {
    this.syncScope();
    this.stale = this.isStale(); // (CR-G1-HOME-AREA-2440: read here, drawn by renderRefresh; checkStale catches the change by age alone)
    // CR-G1-HOME-AREA-2440 (06:RENDER-1): the mini cross-section's catalogue is asked for here, the first time the widget is on or the editor
    // opens (was: started from xsOffered() inside the render)
    if (!this.xsCatAsked && this.tree && !this.forbidden && this.xsMayRead()) {
      const xs = this.homeOf(this.tree).config.xsection;
      if (xs.on || xs.phone_on === true || this.lay.editing) void this.loadXsCatalog();
    }
    // CR-HOME-LAZY-2440: the tiles' panel / the quick sheet stay rendered from the first time one is asked for (was: noted inside the render)
    if (this.panel) this.panelUsed = true;
    if (this.quick) this.quickUsed = true;
    // never hide what is selected: a floor that gets selected (the tree, a floor card, the filter) opens in the tree
    if ((changed.has('selected') || changed.has('sub')) && this.collapsed.has(this.selected)) this.setCollapsed(this.selected, false);
    // another floor was picked, or the sub-area is gone: the whole floor again, never an empty screen
    if (this.sub && this.tree && !this.partOf(this.selected)) this.sub = '';
    // CR-HOME-RELOAD-2436 (06:DB-1): the plan view's catalogue is read the first time that view shows (was: started inside renderPlan)
    if (this.layout === 'plan' && this.planState === 'idle' && this.tree) void this.loadPlanFloors();
    // HOME-EDIT-DRAWER-2351: a card picked on the page (or its device tiles opened) shows its panel - the drawer opens on the card
    // tab; when the pick is cleared the drawer goes back to the screen tab. Focus stays where it is (a card moved by the arrows keeps it).
    const sel = this.lay.editing ? this.lay.tileCard ?? this.lay.selected : null;
    if (sel !== this.drawerSel) {
      this.drawerSel = sel;
      if (sel) {
        this.drawerTab = 'card';
        this.drawerOpen = true;
      } else if (this.drawerTab === 'card') this.drawerTab = 'home';
    }
    // HOME-EDIT-DRAWER-2351 (owner 02.11, round 14): a CLOSED drawer gives its column back to the preview (devices-layout-css.ts keys
    // the page's reserved padding on data-he-free) unless home.screen.edit_drawer_space = keep. Only the side drawer (from 1200 px)
    // reserves a column; below that (tablet, phone) the attribute changes nothing. Set before this render, so the measurements in
    // updated() already see the new width; the width changes without a window resize, so the fit and the tree height start again.
    const free = this.lay.editing && !editDrawerReserved(this.screen.edit_drawer_space, this.drawerOpen);
    if (free !== this.hasAttribute('data-he-free')) {
      this.toggleAttribute('data-he-free', free);
      this.fitKey = '';
      window.cancelAnimationFrame(this.fitTimer);
      this.fitTimer = 0;
    }
  }

  /** FLOOR-SUBAREAS-2850: a floor, or one sub-area of it. */
  private pick(floorId: string, sub = '') {
    this.selected = floorId;
    this.sub = sub;
  }

  /** The picked sub-area of this floor: the floor with its rooms and their counts only. Nothing here acts on it as a whole (that is another row):
   * the floor's own action would act on the whole floor, so it is not offered. */
  private partOf(floorId: string): FloorPart | null {
    if (!this.sub || this.selected !== floorId || !this.tree || this.lay.editing) return null;
    const b = this.scope.inBuilding;
    const f = (b ? scopeTree(this.tree, b) : this.tree).floors.find((x) => x.floor_id === floorId);
    const g = f && groupRooms(f.areas, f.sub_areas)?.subs.find((x) => x.sub.sub_area_id === this.sub);
    return f && g ? { sub: g.sub, floor: { ...f, areas: g.areas, sub_areas: undefined, counts: sumCounts(g.areas.map((a) => a.counts)), climate: [], can_bulk: false } } : null;
  }

  private toggleSub(key: string) {
    const next = new Set(this.openSubs);
    if (!next.delete(key)) next.add(key);
    this.openSubs = next;
    try {
      localStorage.setItem(openSubsKey(), JSON.stringify([...next]));
    } catch {
      /* private mode: the choice lasts for this visit only */
    }
  }

  private setCollapsed(id: string, collapse: boolean) {
    const next = new Set(this.collapsed);
    if (collapse) next.add(id);
    else next.delete(id);
    this.collapsed = next;
    writeCollapsed(next);
  }

  /** The master toggle beside "כל המבנה": every floor that has area rows folds, or (when all are folded) unfolds. */
  private toggleAllFloors(floors: DeviceFloor[]) {
    const withAreas = floors.filter((f) => f.areas.length);
    const next = new Set(this.collapsed);
    if (withAreas.every((f) => next.has(f.floor_id))) withAreas.forEach((f) => next.delete(f.floor_id));
    else withAreas.forEach((f) => next.add(f.floor_id));
    this.collapsed = next;
    writeCollapsed(next);
  }

  /** CR-HOME-LAZY-2440: the tiles' panel / the area quick sheet were needed once - from then on the (closed) element stays, as it always did. */
  private panelUsed = false;
  private quickUsed = false;
  private panelsWarmed = false;
  /** CR-MODAL-STACK-B-2442: the phone's tree sheet in the shared modal stack. */
  private readonly treeLayer = {};

  protected updated() {
    if (this.tree && !this.panelsWarmed) {
      this.panelsWarmed = true;
      warmHomePanels(() => this.requestUpdate()); // idle: the first press on a tile or an area rarely waits for the network
    }
    syncLayer(this.treeLayer, !!this.renderRoot.querySelector('[data-tree-sheet]'));
    loadPendingScreens(this.renderRoot, () => this.requestUpdate(), true); // the plan view's map chunk (not the shell's route: data-shell-ready does not wait for it)
    if (this.treeSheet !== this.treeSheetShown) {
      this.treeSheetShown = this.treeSheet;
      const byKey = this.treeSheetByKey;
      this.treeSheetByKey = false;
      if (this.treeSheet) requestAnimationFrame(() => this.renderRoot.querySelector<HTMLElement>('[data-tree-sheet] .sh .x')?.focus({ preventScroll: true }));
      else if (byKey) requestAnimationFrame(() => this.renderRoot.querySelector<HTMLElement>('[data-phone-tree]')?.focus({ preventScroll: true }));
    }
    this.syncEditFromRoute();
    // HOME-EDIT-DRAWER-2351: focus into the drawer once it is drawn (edit mode entered, or opened from the bar): its selected tab
    if (this.drawerFocus && this.lay.editing && this.drawerOpen) {
      const tab = this.renderRoot.querySelector<HTMLElement>('[data-home-drawer] [role="tab"][aria-selected="true"]');
      if (tab) {
        this.drawerFocus = false;
        requestAnimationFrame(() => tab.focus({ preventScroll: true }));
      }
    }
    // HOME-295: no connection greys the last values (CSS keys on the host); the scrolling tree takes exactly the height that is left
    this.toggleAttribute('data-offline', this.offline);
    // (a control screen never scrolls: on a wide screen the tree - every floor with tree_scroll, the first ones with "more" - scrolls inside
    // the height that is left under the summary)
    const tree = this.renderRoot.querySelector<HTMLElement>('.split > nav.tree');
    if (tree && window.innerWidth >= FIT_MIN_WIDTH && !this.lay.editing) {
      const sc = scrollParentOf(this);
      const top = tree.getBoundingClientRect().top + (sc?.scrollTop ?? 0);
      let max = Math.max(160, Math.floor(window.innerHeight - top - 28));
      tree.style.maxBlockSize = `${max}px`;
      // MULTIBUILDING-HOME-2330 gate (tablet 1024x768): the 28 px is a guess of the room under the tree; where the page area's own bottom
      // padding is larger, a tree that reaches its maximum made the page scroll by the difference (10 px at fit step 2). Whatever the page
      // area still overflows by while the tree is the column that reaches lowest comes off the tree (it scrolls inside its own panel).
      const over = sc ? sc.scrollHeight - sc.clientHeight : 0;
      if (over > 0) {
        const tb = tree.getBoundingClientRect().bottom;
        const other = [...(tree.parentElement?.children ?? [])].filter((el) => el !== tree).reduce((b, el) => Math.max(b, el.getBoundingClientRect().bottom), 0);
        const cut = Math.min(over, Math.ceil(tb - other));
        if (cut > 0) {
          max = Math.max(160, max - cut);
          tree.style.maxBlockSize = `${max}px`;
        }
      }
    } else tree?.style.removeProperty('max-block-size');
    const vk = `${this.layout}|${this.lay.editing}`;
    if (vk !== this.viewKey) {
      this.viewKey = vk;
      notifyScreenViews(); // the user menu's view choice re-reads the value (and hides itself while the layout editor is open)
    }
    if (!this.fitTimer) this.fitTimer = window.requestAnimationFrame(this.measureFit);
    // HOME-FIT-FOLLOWUPS-2550: a building switch packs before its first paint (packNow)
    if (this.level !== this.fitSyncLevel) {
      if (this.fitSyncLevel) this.fitSync = FIT_SYNC_STEPS;
      this.fitSyncLevel = this.level;
    }
    if (this.fitSync > 0) this.packNow();
    const body = this.renderRoot.querySelector('.page-body');
    if (body !== this.fitObserved) {
      this.fitObs?.disconnect();
      this.fitObserved = body;
      if (body) {
        this.fitObs ??= new ResizeObserver(() => {
          if (!this.fitTimer) this.fitTimer = window.requestAnimationFrame(this.measureFit);
        });
        this.fitObs.observe(body);
      }
    }
    this.watchPageArea();
  }

  /** HOME-FIT-FOLLOWUPS-2550: the measure of a building switch, run before the browser paints. The packing steps one level per measure,
   * and a measure used to wait for the next animation frame - so a new building that needs a tighter step than the old one (the
   * shared building after building ג on a tablet: fit 0 -> 1) was painted once at the old step, 5-9 px over the page (RELEASE-2540-TRAIN
   * section 6, B). Here the measure runs in a microtask after this render and after the children it drew have drawn (their updates were
   * queued during it; three hops reach three levels deep), and a step it takes renders and measures again the same way - all before the
   * next paint. Bounded: at most FIT_SYNC_STEPS measures per switch, and the run ends at the first measure that changes nothing. */
  private packNow() {
    queueMicrotask(() =>
      queueMicrotask(() =>
        queueMicrotask(() => {
          if (this.fitSync <= 0 || !this.isConnected) return;
          this.fitSync -= 1;
          const before = `${this.fit}|${this.fitFold}|${this.fitSqueeze}`;
          window.cancelAnimationFrame(this.fitTimer);
          this.fitTimer = 0;
          this.measureFit();
          if (`${this.fit}|${this.fitFold}|${this.fitSqueeze}` === before) this.fitSync = 0; // settled: the frames take over as before
        }),
      ),
    );
  }

  /** HOME-FIT-FOLLOWUPS-2550: one ResizeObserver on the page area and its direct children (the screen's own wrapper shrinks when
   * something above it arrives; a child that grows is seen itself). Bounded: a ResizeObserver reports only boxes that really changed
   * size (a page at rest reports nothing); a notification only asks for the usual measure, at most one per animation frame (the shared
   * `fitTimer`); and the measure only ever packs tighter for a given fit key (fit 1, fit 2, b's fold, the squeeze - four steps at most), so
   * a run of notifications that its own steps cause ends once the packing settles. No timer, no loosening, no new state. */
  private watchPageArea() {
    const sc = this.isConnected ? scrollParentOf(this) : null;
    if (sc !== this.fitArea) {
      this.fitAreaObs?.disconnect();
      this.fitArea = sc;
      this.fitAreaKids = new WeakSet();
      if (!sc) return;
      this.fitAreaObs ??= new ResizeObserver(this.onPageArea);
      this.fitAreaObs.observe(sc);
    }
    if (!sc || !this.fitAreaObs) return;
    for (const el of Array.from(sc.children)) {
      if (this.fitAreaKids.has(el)) continue;
      this.fitAreaKids.add(el);
      this.fitAreaObs.observe(el);
    }
  }

  private onPageArea = () => {
    if (!this.isConnected) return;
    // XBROWSER-FIX-2620 (cross-browser run of 2.61.0, D3): a child that arrived since is observed in the next frame, never inside this
    // delivery - observe() reports at once, and a new observation at the depth just delivered is skipped: WebKit then raises "ResizeObserver
    // loop completed with undelivered notifications" (Chromium let it pass). Its first notification still comes back here once.
    if (!this.fitAreaRaf) {
      this.fitAreaRaf = window.requestAnimationFrame(() => {
        this.fitAreaRaf = 0;
        if (this.isConnected) this.watchPageArea();
      });
    }
    if (!this.fitTimer) this.fitTimer = window.requestAnimationFrame(this.measureFit);
  };

  static styles = [...devicesBuildingStyles, srOnlyStyles]; // A11Y-FOLLOWUPS-2560: `.sr` = the area row's spoken tail

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener('sw-multi-building', this.onMulti);
    this.offXs = onXsOptions(() => this.requestUpdate()); // XS-MINI-WIDGET-2351: the widget follows the installation's cross-section options
    this.prefsReady = Promise.all([
      loadDevicesPrefs().then((p) => {
        this.prefs = p;
        applyDevicesPrefs(this, p);
        if (!this.layoutChosen) this.layout = p.defaultView;
      }),
      loadHomeSettings().then((h) => {
        if (!this.lay.editing) this.homeSaved = h;
      }),
      loadPersonalRow().then((p) => {
        this.personalRow = Object.keys(p).length ? p : null;
      }),
      loadScreenDisplay().then((d) => {
        this.infoStyle = d.infoStyle;
        this.floorTitleLines = d.floorTitleLines;
        this.bulkIdle = d.bulkIdle;
      }),
      // HOME-295: the display options and the user's own (his summary tiles / phone area)
      loadHomeScreen().then((s) => {
        if (!this.lay.editing) this.screenSite = s;
      }),
      loadPersonal().then((p) => {
        this.screenPersonal = p.screen ?? {};
      }),
      // HOMEINFO-295: may this caller change the installation's info style from the edit bar (system.configure)? Demo: yes, in memory.
      (isApi() ? getSettings().then((x) => x.can_edit === true, () => false) : Promise.resolve(true)).then((ok) => {
        this.infoCanEdit = ok;
      }),
    ]).then(() => undefined);
    window.addEventListener('resize', this.onResize);
    window.addEventListener(HOME_PERSONAL_EVENT, this.onPersonal);
    void this.loadMediaScreens();
    this.setupLive();
    void this.loadElevators().then((ok) => this.live.markRead('elevators', ok));
    void this.loadTemperature().then((ok) => this.live.markRead('temperature', ok));
    void this.loadGenerators().then((ok) => this.live.markRead('generators', ok));
    void this.loadDoors().then((ok) => this.live.markRead('doors', ok));
    void this.loadNotices().then((ok) => this.live.markRead('notices', ok));
    void this.loadPresence().then((ok) => this.live.markRead('presence', ok));
    // the view choice (cards | tiles) lives in the user menu, not on the page (home redesign follow-up)
    this.registerView();
    void this.prefsReady.then(() => this.registerView()); // K88: the plan view appears once plan.surfaces says so
    // the tiles' panel follows the address (a deep link from search or the Live overview, or this screen's own tiles)
    this.offRoute = onRouteChange((r) => {
      if (r.segments[0] !== 'devices' || (r.segments[1] ?? 'building') !== 'building') return;
      this.requestUpdate(); // `?edit=1` comes and goes with the address (syncEditFromRoute, in updated())
      const want = panelFromParams(r.params);
      if (!want) {
        this.panel = null;
        this.pushedPanel = false; // Back already left the panel's entry
        return;
      }
      const cur = this.panel;
      if (cur && cur.kind === want.kind && cur.scope === want.scope && cur.id === want.id) {
        if (cur.filter !== want.filter) this.panel = { ...cur, filter: want.filter };
        return;
      }
      this.panel = { ...want, name: this.scopeName(want.scope, want.id) };
    });
    if (!isApi()) {
      this.demoState = new URLSearchParams(location.search).get('hs_state') ?? '';
      this.tree = { ...demoTreeFor(this.demoState), home: demoHome() };
      this.sync = DEMO_DEVICES_TREE.sync;
      // MULTIBUILDING-HOME-2330: `?mb=1` (or `?mb=alarm`) - the demo site of four buildings and "משותף"
      const mb = new URLSearchParams(location.search).get('mb');
      if (mb) {
        const d = demoSite(mb, this.tree);
        this.tree = { ...d.tree, home: demoHome() };
        this.siteSrc = { buildings: d.buildings, links: d.links, siteName: d.siteName };
        // MAPPING-ASSIST-2330: `?mb=off` = four mapped buildings with the multi-building view switched off; the demo switch wins once used
        this.multiOn = mb !== 'off';
        void multiBuildingOn().then((on) => (this.multiOn = on));
      }
      return;
    }
    void this.loadSite();
    if (!canAnywhere('devices.read')) {
      this.forbidden = true;
      return;
    }
    void this.reloadTree();
    // CR-G1-HOME-AREA-2440 (06:PERF-6): no 15 s ticker any more - it re-rendered (and re-measured) the whole home screen only so the refresh
    // button's tooltip ("לפני …") kept up; the tooltip is now written when the pointer or the focus reaches the button (refreshHover), and the
    // stale dot is checked quietly (checkStale: a render only when it changes)
    this.staleTimer = window.setInterval(this.checkStale, 15_000);
    this.stop = subscribeHa(
      (m) =>
        routeDevicePush(m, {
          entity: () => {
            this.scheduleReload();
            // HOMELIVE-295: a state moved - the elevators / temperature / generators derive from states, so they re-read (bounded: at most one read per source per 15 s)
            for (const id of ['elevators', 'temperature', 'generators']) this.live.nudge(id);
          },
          structure: (reason) => {
            // an entity moved / an area renamed / a device added or removed in HA: same throttled refetch, plus a note.
            // The push of this user's own "רענן" is skipped: refreshFromHa refetches once itself.
            if (Date.now() >= this.manualUntil) this.scheduleReload();
            if (reason !== 'resync') this.flashStructure(); // LOWS-BACKEND-2550: a forced refetch is not a structure change
          },
          connected: (on) => {
            this.sync = withConnected(this.sync, on);
            this.scheduleReload();
          },
          heartbeat: (sync) => (this.sync = sync),
        }),
      (connected) => {
        if (connected) this.scheduleReload(); // pushes sent while the socket was down are gone: catch up now
      },
    );
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    removeLayer(this.treeLayer);
    this.fitObs?.disconnect();
    this.fitObs = null;
    this.fitObserved = null;
    this.fitAreaObs?.disconnect(); // HOME-FIT-FOLLOWUPS-2550
    this.fitAreaObs = this.fitArea = null;
    window.cancelAnimationFrame(this.fitAreaRaf);
    this.fitAreaRaf = 0;
    this.fitSync = 0;
    window.clearTimeout(this.looseTimer);
    window.removeEventListener('sw-multi-building', this.onMulti);
    this.offXs?.();
    this.offXs = null;
    this.offRoute?.();
    this.offRoute = null;
    this.stop?.();
    this.stop = null;
    this.reloads.cancel();
    window.clearTimeout(this.flashTimer);
    window.clearInterval(this.staleTimer);
    this.flashTimer = this.staleTimer = 0;
    window.clearTimeout(this.noteTimer);
    window.cancelAnimationFrame(this.fitTimer);
    window.clearTimeout(this.fitRecheckTimer);
    this.noteTimer = this.fitTimer = this.fitRecheckTimer = 0;
    window.removeEventListener('resize', this.onResize);
    this.resizeFrame.cancel();
    this.live.stop();
    for (const id of ['elevators', 'temperature', 'generators', 'doors', 'notices', 'presence', 'tree']) this.live.remove(id);
    window.removeEventListener(HOME_PERSONAL_EVENT, this.onPersonal);
    this.offView?.();
    this.offView = null;
  }

  private noteTimer = 0;

  /** The outcome of a refresh press, for a few seconds (a short confirmation, not a standing line). */
  private noteRefresh(text: string) {
    this.refreshNote = text;
    window.clearTimeout(this.noteTimer);
    if (text) this.noteTimer = window.setTimeout(() => (this.refreshNote = ''), 6000);
  }

  private flashStructure() {
    this.structureFlash = true;
    window.clearTimeout(this.flashTimer);
    this.flashTimer = window.setTimeout(() => (this.structureFlash = false), STRUCTURE_FLASH_MS);
  }

  /** "רענן מ-Home Assistant": the server re-reads HA's registries; a change also arrives as structure_changed, but the
   * tree is refetched here anyway so the answer never depends on the push socket being up. */
  private async refreshFromHa() {
    if (this.refreshing) return;
    this.refreshing = true;
    this.noteRefresh('');
    this.manualUntil = Number.POSITIVE_INFINITY; // the push this request causes may arrive before its answer
    try {
      const r = await refreshDevicesFromHa();
      this.sync = r.sync;
      if (r.changed) this.flashStructure();
      else this.noteRefresh(tr('אין שינויים במבנה'));
      await this.load();
      this.live.refreshAll(['tree']); // HOMELIVE-295: the button refreshes every widget, not only the structure
    } catch (err) {
      this.noteRefresh(describeError(err));
      // No answer (429, 502, 503 ...): nothing was refetched here, so a real HA change pushed meanwhile must not be
      // lost - stop skipping pushes at once and refetch the tree (re-review leftover).
      this.manualUntil = 0;
      this.refreshing = false;
      this.scheduleReload();
      return;
    } finally {
      if (this.refreshing) {
        this.refreshing = false;
        this.manualUntil = Date.now() + MANUAL_PUSH_GRACE_MS;
      }
    }
  }

  /** CR-G1-HOME-AREA-2440 (06:DUP-10): the shared throttle (devices-shared.ts) - one refetch per window while pushes keep coming. */
  private readonly reloads = new ReloadThrottle(REFRESH_WINDOW_MS, () => void this.reloadTree());

  private scheduleReload() {
    this.reloads.schedule();
  }

  private async load() {
    if (this.loading) {
      this.loadAgain = true;
      return;
    }
    this.loading = true;
    try {
      // the first paint already carries the installation's style and first view (no smplwise -> glass flash)
      const [t] = await Promise.all([getDevicesTree(), this.prefsReady]);
      this.tree = t;
      this.sync = t.sync;
      this.error = '';
      this.treeFailed = false;
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) this.forbidden = true;
      else {
        this.error = describeError(err);
        this.treeFailed = true;
      }
    } finally {
      this.loading = false;
      if (this.loadAgain) {
        this.loadAgain = false;
        void this.load();
      }
    }
  }

  render() {
    // owner notes 2026-09-30: the title is the installation's own text (edit mode), empty = the default; shown live while editing
    const heading = ((this.lay.editing && this.homeDraft ? this.homeDraft.title : this.homeSaved.title).trim() || HOME_TITLE_DEFAULT);
    if (this.forbidden) {
      return html`<sw-page heading=${heading} subheading=${tr('המבנה')}><sw-state-panel data-devices-state="no_permission" state="forbidden" heading=${tr('אין לך הרשאת צפייה בחשמל והתקנים')} hint=${tr('נדרשת ההרשאה צפייה בחשמל והתקנים. פנה למנהל המערכת.')}></sw-state-panel></sw-page>`;
    }
    const full = this.tree;
    if (!full) {
      return html`<sw-page heading=${heading} subheading=${tr('המבנה')} wide>${this.error
        ? html`<sw-state-panel data-devices-state="load_error" state="error" heading=${tr('לא ניתן לטעון את עץ המבנה')} hint=${this.error} actionLabel=${tr('נסה שוב')} @action=${() => void this.load()}></sw-state-panel>`
        : this.renderSkeleton()}</sw-page>`;
    }
    // MULTIBUILDING-HOME-2330: a site of several buildings - the site level (cards + grouped tree) or one building's home (today's home
    // scoped to it). One building (site() = null): t is the tree itself and nothing below changes. The layout editor works on the whole.
    // CR-G1-HOME-AREA-2440 (06:RENDER-1): settled in willUpdate (syncScope) - the render no longer writes the level or the scope fields
    const { site, inBuilding } = this.scope;
    const atSite = this.atSiteLevel;
    const t = inBuilding ? scopeTree(full, inBuilding) : full;
    // POLISH-295 (owner approval 2026-10-25): no technical line under the title (floors · areas · devices · demo data) - clean operator screen
    const connected = this.sync?.connected ?? false;
    this.lay.prepare(this.layGrids(t));
    // home redesign: the direction (a / b / c) and the widgets, from the server's block (the caller's personal override already
    // applied there) or, while editing, from the draft
    const h = this.homeOf(t);
    const items = this.widgetItems(t, h);
    let layout = this.widgetLayout(h.direction, h.config);
    // HOME-295: the info row of the new home (`auto`, the cards view) is the approved mockup's compact row of cards, not the tall band
    if (!this.lay.editing && this.infoStyle === 'auto' && layout === 'hero' && window.innerWidth >= FIT_MIN_WIDTH) layout = 'row';
    // HOME-295 (owner answer 8): on a landscape tablet the "כיבוי במבנה" card drops (the action stays in the floor menu) - a setting
    const dropQuick = !this.lay.editing && (this.screen.quick_card === 'hide' || (this.screen.building_off_tablet === 'hide' && isTabletLandscape(window.innerWidth, window.innerHeight)));
    const quickShown = dropQuick || items.some((i) => i.id === 'quick' && i.avail === 'ok');
    const alarmShown = items.some((i) => i.id === 'alarm' && i.avail === 'ok');
    // POLISH-295: in the thin-bar style the clock, the weather, Shabbat and the alarm leave the card band for the header (edit mode
    // keeps every card: that is where they are switched on, sized and ordered). HOME-295 (owner answer 5): `auto` = the cards in the
    // cards view, the bar in tiles. HOMEINFO-295: the edit view follows the chosen style too (the four are switched on / sized / ordered in the editor's list).
    const bar = this.effectiveInfo() === 'bar';
    // (the mockup: with an alert row or the no-connection row on a tablet / 1366 screen, the multimedia card folds so nothing scrolls)
    const banner = !this.lay.editing && (this.offline || homeAlerts(t).some((x) => !this.acked.includes(`${x.scope}:${x.id}`)));
    const dropMedia = banner && window.innerWidth <= 1366;
    const cardItems = (bar ? items.filter((i) => !AMBIENT_WIDGETS.includes(i.id)) : items).filter((i) => !(dropQuick && i.id === 'quick') && !(dropMedia && i.id === 'media'));
    this.cardIds = cardItems.map((i) => i.id);
    const ambient = bar ? items.filter((i) => AMBIENT_WIDGETS.includes(i.id) && i.avail === 'ok') : [];
    const widgets = this.renderWidgets(t, h, cardItems, layout);
    const sideLayout = layout === 'side' && cardItems.length > 0;
    const body = html`${!t.floors.length
        ? html`<sw-state-panel icon="building" data-devices-state="empty" state="empty" heading=${t.scoped ? tr('אין התקנים בקומות שלך') : tr('אין קומות ואזורים')} hint=${t.scoped ? tr('מוצגות רק הקומות שבהרשאתך.') : tr('המבנה יופיע כאן כשיוגדרו קומות ואזורים.')}></sw-state-panel>`
        : nothing}
      ${this.layout === 'cards' ? this.renderCards(t, sideLayout) : this.layout === 'plan' ? this.renderPlan(t, sideLayout) : this.renderTiles(t, sideLayout)}`;
    // owner notes 2026-09-30: no "ערוך פריסה" button here (the user menu's "עריכת המסך הראשי" opens `?edit=1`); the header
    // row carries only a "not synced" chip when the state is NOT fine, and a small refresh icon
    return html`<sw-page heading=${heading} wide ?data-squeeze=${this.fitSqueeze} @bulk-request=${this.onBulkRequest}>
      <div slot="actions" class="hdr">
        ${ambient.length ? html`<home-ambient-bar .items=${ambient} .config=${h.config} .data=${h.data} .zone=${h.time_zone}></home-ambient-bar>` : nothing}
        ${t.scoped ? html`<sw-badge kind="partial" label=${tr('לפי הקומות שלך')}></sw-badge>` : nothing}
        ${isApi() && !connected && !this.offline ? html`<sw-badge data-devices-sync kind="stale" label=${tr('לא מסונכרן')}></sw-badge>` : nothing}
        ${isApi() ? this.renderRefresh() : nothing}
      </div>
      ${this.error && !this.offline ? html`<sw-state-panel compact state="error" heading=${tr('הרענון האחרון נכשל')} hint=${this.error}></sw-state-panel>` : nothing}
      <div class="page-body" data-home-direction=${h.direction} data-home-layout=${layout} data-fit=${this.fit} ?data-squeeze=${this.fitSqueeze} data-site-mode=${site ? (atSite ? 'site' : 'building') : nothing}>
        ${this.lay.renderBar()}
        ${site ? this.renderSiteBar(site, t, atSite || !quickShown) : nothing}
        ${this.renderBanner(t)}
        ${sideLayout && !atSite ? nothing : widgets}
        ${this.renderKpis(t.building, alarmShown)}
        ${atSite
          ? html`<home-site-view .model=${site!.model} .buildings=${site!.shown} ?canOff=${(this.bulkAllowed || !isApi()) && site!.shown.some((b) => bulkTargets(full, b).length > 0)} ?offline=${this.offline}
              @site-go=${this.onSiteGo} @site-off=${(e: CustomEvent<{ building: string }>) => this.openSiteOff('all_off', e.detail.building)}></home-site-view>`
          : html`${this.isPhone && !this.lay.editing && !this.phoneAll && this.layout !== 'plan' ? this.renderPhoneFloors(t) : nothing}
        ${sideLayout
          ? html`<div class="bgrid" data-side=${h.side} data-fit=${this.fit} data-bgrid>
              <div class="bmain">${this.renderToolbar(t, !quickShown, true)}${body}</div>
              <div class="bside" data-home-column>${widgets}</div>
            </div>`
          : html`${this.renderToolbar(t, !quickShown, false)}${body}`}`}
      </div>
      ${this.bulkAllowed ? html`<devices-bulk-dialog .building=${this.ctlBuilding} @bulk-done=${() => void this.load()}></devices-bulk-dialog>` : nothing}
      ${site ? html`<home-site-off @bulk-done=${() => void this.load()}></home-site-off>` : nothing}
      ${t.floors.some((f) => f.can_rename || f.areas.some((a) => a.can_rename) || f.sub_areas?.some((s) => s.can_rename)) ? html`<place-rename @place-renamed=${() => void this.load()}></place-rename>` : nothing}
      ${this.lay.editing ? this.renderEditDrawer(t) : this.lay.renderPanel()}
      ${this.renderSheets(t)}
      ${this.renderQuickSheet()}
      ${looseNotice(this.looseNote, this.undoLoose, () => this.showLooseNote(null))}
      ${this.xsLightsOf ? this.renderXsLights() : nothing}
      ${this.renderTilesPanel()}
    </sw-page>`;
  }

  /** The tiles' panel of the screen. CR-HOME-LAZY-2440: its module is a chunk of its own - the element is rendered from the first time a
   * panel is asked for (or once the idle warm-up brought the chunk), and stays from then on; updated() fetches the chunk when needed. */
  private renderTilesPanel() {
    if (!this.panelUsed && !screenDefined('devices-tiles-panel')) return nothing;
    const part = this.panel?.scope === 'floor' ? this.partOf(this.panel.id) : null; // the list of a picked sub-area: its rooms, one by one
    return html`<devices-tiles-panel .areaFilter=${part?.floor.areas.map((a) => a.area_id) ?? null} .subName=${part?.sub.name ?? ''} .building=${this.ctlBuilding} .bulkHold=${this.atSiteLevel ? SITE_BULK_HOLD : ''} ?open=${!!this.panel} .kind=${this.panel?.kind ?? 'lights'} .scope=${this.panel?.scope ?? 'building'} .scopeId=${this.panel?.id ?? ''} .scopeName=${this.panel?.name || this.scopeName(this.panel?.scope ?? 'building', this.panel?.id ?? '')} .filter=${this.panel?.filter ?? 'all'} @panel-close=${this.closePanel} @panel-filter=${this.onPanelFilter} @panel-changed=${() => this.scheduleReload()} @panel-navigate=${this.onPanelNavigate}></devices-tiles-panel>`;
  }

  /** HOME polish (2026-10-10): the loading state is the screen's own shape - the widget band, the summary strip, the tree and two
   * floor cards as skeleton blocks (tokens `--sw-skeleton` / `--sw-skeleton-shine`; the shimmer stops under reduced motion) -
   * so the first paint does not jump when the tree arrives. */
  private renderSkeleton() {
    const block = (cls: string) => html`<div class=${`skl ${cls}`}></div>`;
    return html`<div class="skeleton" data-devices-state="loading" role="status" aria-label=${tr('טוען…')} aria-busy="true">
      <div class="skl-band">${block('wg')}${block('wg')}${block('wg')}${block('wg')}</div>
      <div class="skl-kpis">${block('kpi')}${block('kpi')}${block('kpi')}${block('kpi')}${block('kpi')}</div>
      <div class="skl-split">
        ${block('tree')}
        <div class="skl-cards">${block('card')}${block('card')}</div>
      </div>
    </div>`;
  }

  /** The toolbar row: the view switch, in direction b the floor filter (the tree is gone there), and - unless the quick-actions
   * widget carries them - the building's bulk buttons. */
  private renderToolbar(t: DeviceTree, showBulk: boolean, floorFilter: boolean) {
    const bulkBuilding = showBulk && this.bulkAllowed && t.can_bulk === true;
    const floors = this.floorsOf(t);
    const filter = floorFilter && floors.length > 1;
    // the view choice (cards | tiles) is in the user menu now (registerScreenView): with neither the floor filter nor the
    // bulk buttons there is nothing to put in this row, so it is not drawn at all
    if (!filter && !bulkBuilding) return nothing;
    return html`<div class="toolbar" data-toolbar>
      ${filter
        ? html`<span class="floor-filter" role="group" aria-label=${tr('קומה')} data-floor-filter>${tr('קומה:')}
            <span class="opts">
              <button type="button" data-floor-filter-btn="all" aria-pressed=${String(this.selected === 'all')} @click=${() => (this.selected = 'all')}>${tr('כל המבנה')}</button>
              ${floors.map((f) => html`<button type="button" data-floor-filter-btn=${f.floor_id} aria-pressed=${String(this.selected === f.floor_id)} @click=${() => this.pick(f.floor_id)}>${bidi(f.name)}</button>`)}
            </span>
          </span>`
        : nothing}
      ${bulkBuilding
        ? html`<span class="bulk-buttons" data-bulk-building>
            <sw-button size="sm" icon="light" data-bulk-kind="lights_off" ?disabled=${this.bulkIdle === 'disabled' && !(t.building.lights_on > 0)} @click=${() => this.building('lights_off')}>${tr('כבה תאורה בלבד')}</sw-button>
            <sw-button size="sm" variant="danger" icon="bolt" data-bulk-kind="all_off" ?disabled=${this.bulkIdle === 'disabled' && !(t.building.lights_on > 0 || t.building.switches_on > 0)} @click=${() => this.building('all_off')}>${tr('כבה הכל בבניין')}</sw-button>
          </span>`
        : nothing}
    </div>`;
  }

  /** CR-007 HA refresh: the manual refresh, when the structure was last read from HA, and "מבנה עודכן" after a change. */
  private renderRefresh() {
    // owner notes 2026-09-30: one small icon-only button; when the structure was last read is only its tooltip. A short
    // outcome (an error / "no change") shows for a few seconds after a press, and "מבנה עודכן" after a real change.
    const stale = this.stale;
    return html`<span class="ha-refresh">
      ${this.structureFlash ? html`<sw-badge data-structure-changed kind="live" label=${tr('מבנה עודכן')}></sw-badge>` : nothing}
      ${this.refreshNote ? html`<span class="refreshed" role="status" data-devices-refresh-note>${this.refreshNote}</span>` : nothing}
      <sw-button size="sm" variant="ghost" icon="refresh" iconOnly label=${this.refreshTip(stale)} data-devices-refresh ?disabled=${this.refreshing} @pointerenter=${this.refreshHover} @focusin=${this.refreshHover} @click=${() => void this.refreshFromHa()}></sw-button>
      ${stale ? html`<span class="stale-dot" data-home-stale aria-hidden="true"></span>` : nothing}
    </span>`;
  }

  /** The refresh button's tooltip and accessible name: "רענן", the stale note, when the values were last confirmed, and when the structure
   * last changed / was last checked ("לפני …"). */
  private refreshTip(stale = this.isStale(), now = Date.now()): string {
    const timing = structureTiming(this.sync, now);
    const at = this.live.lastOkAt();
    const updated = at ? `${hl('updated')} ${timeText(new Date(at))}` : '';
    return [this.refreshing ? tr('מרענן…') : tr('רענן'), stale ? hl('stale') : '', updated, timing.changed, timing.checked].filter(Boolean).join(' · ');
  }

  /** CR-G1-HOME-AREA-2440 (06:PERF-6): the "לפני …" words are brought up to date on the button alone when the pointer or the focus reaches
   * it (the tooltip and the accessible name are read then) - not by re-rendering the whole screen every 15 s. A render that follows
   * writes the same text again, or a newer one. */
  private refreshHover = (e: Event) => {
    const btn = e.currentTarget as HTMLElement | null;
    const tip = this.refreshTip();
    if (btn && btn.getAttribute('label') !== tip) btn.setAttribute('label', tip);
  };

  /** The floors as this render shows them: the tree's own order (the installation's floor order, applied by the server),
   * or - while the order is being edited - the draft's, so the tree and the cards / tiles preview it. */
  private floorsOf(t: DeviceTree): DeviceFloor[] {
    return this.lay.editing && this.homeDraft ? orderFloors(t.floors, this.homeDraft.floorOrder) : t.floors;
  }

  /** The slice-1 presentation: floor sections with area tiles (the "⋯" popover on each tile for a bulk holder) - now beside
   * the floors tree, as in the cards view, and packed side by side so the whole screen fits the viewport (owner notes
   * 2026-09-30, item 7). */
  private renderTiles(t: DeviceTree, noTree = false) {
    if (!t.floors.length && !t.unassigned.counts.entities) return nothing;
    const all = this.floorsOf(t);
    const shown = this.selected === 'all' ? all : all.filter((f) => f.floor_id === this.selected);
    const phoneOne = this.isPhone && !this.lay.editing && !this.phoneAll && this.selected !== 'all'; // HOME-295: a phone shows one floor at a time once a floor is picked; the first, default choice is every floor (owner 2026-10-29)
    const floors = phoneOne ? [this.phoneFloorOf(all)].filter((f): f is DeviceFloor => !!f) : shown.length ? shown : all; // a floor that vanished from the tree: back to everything
    // OWNER-R12-2341 (6A): the tiles view's "ללא שיוך" section follows home.screen.tree_unassigned exactly like the tree row
    const loose = !phoneOne && (this.selected === 'all' || !shown.length) && (t.unassigned.counts.entities || !t.scoped) && tilesUnassignedShown(this.screen.tree_unassigned, this.lay.editing);
    return html`<div class="split" data-layout-view="tiles" data-fit=${this.fit} ?data-no-tree=${noTree}>
      ${noTree ? nothing : this.renderTreePanel(t)}
      <div class="floors" data-floors>
        ${repeat(floors, (f) => f.floor_id, (f) => this.renderFloor(f))}
        ${loose
          ? html`<section class=${classMap({ floor: true, laid: this.lay.gridOn('areas:unassigned') })} style="--n:1" data-floor="unassigned">
              <div class="floor-head"><h2>${tr('ללא שיוך')}</h2><span class="level">${tr('התקנים שאינם משויכים לאזור')}</span></div>
              ${this.renderAreasGrid('areas:unassigned', html`${this.lay.wrap('area:unassigned', this.renderTile({ area_id: 'unassigned', name: t.unassigned.name, icon: null, floor_id: null, counts: t.unassigned.counts, has_camera: false }, true))}`)}
            </section>`
          : nothing}
      </div>
    </div>`;
  }

  /** The approved mockup's presentation: the tree panel and the floor cards. */
  private renderCards(t: DeviceTree, noTree = false) {
    if (!t.floors.length && !t.unassigned.counts.entities) return nothing;
    const all = this.floorsOf(t);
    const shown = this.selected === 'all' ? all : all.filter((f) => f.floor_id === this.selected);
    let floors = shown.length ? shown : all; // a floor that vanished from the tree: back to everything
    // HOME-295 (owner answer 7): more floors than one row holds - four cards on a desktop (three on a landscape tablet), the rest through
    // the tree ("עוד קומות", or the scrolling tree - many_floors); a phone shows one floor at a time (renderPhoneFloors)
    const max = floorCardsMax(window.innerWidth);
    let cols = '';
    if (this.phoneAll) floors = all;
    else if (this.isPhone && !this.lay.editing && this.selected !== 'all') floors = [this.phoneFloorOf(all)].filter((f): f is DeviceFloor => !!f);
    else if (!this.lay.editing && !this.gridAttrs('fcards').on && this.selected === 'all' && window.innerWidth >= 900) {
      // the floors share ONE row (the mockup: three floors = three columns), at most `max` of them
      floors = floorCardsSplit(all, 'all', max).shown;
      cols = String(Math.max(1, Math.min(all.length, max)));
    }
    // HOME-295: "ללא שיוך" sits at the foot of the tree (the mockup); its own card only where no tree is drawn (a portrait tablet)
    // TREE-HIDE-UNASSIGNED-2331: that card stands in for the tree's row, so it follows the same choice (the layout editor still lays it out)
    const loose = (this.selected === 'all' || !shown.length) && !this.isPhone && window.innerWidth < 900 && (t.unassigned.counts.entities || !t.scoped) && !cols && treeUnassignedShown(this.screen.tree_unassigned, false);
    return html`<div class="split" data-layout-view="cards" data-fit=${this.fit} ?data-no-tree=${noTree}>
      ${noTree ? nothing : this.renderTreePanel(t)}
      <div class=${classMap({ fcards: true, 'lay-grid': this.gridAttrs('fcards').on })} data-lay-grid="fcards" data-lay-cols=${this.gridAttrs('fcards').cols} ?data-lay-phone-preview=${this.gridAttrs('fcards').phone} data-cols=${cols || nothing} data-floor-count=${all.length}>
        ${repeat(floors, (f) => f.floor_id, (f) => this.lay.wrap(`floor:${f.floor_id}`, this.renderFloorCard(f)))}
        ${loose || (this.lay.editing && (t.unassigned.counts.entities || !t.scoped))
          ? this.lay.wrap('floor:unassigned', html`<section class="fcard loose" data-floor-card="unassigned" data-lay-key="floor:unassigned">
              <header><h2>${tr('ללא שיוך')}</h2><span class="lit">${tr('{entities} התקנים שאינם משויכים לאזור', { entities: t.unassigned.counts.entities })}</span></header>
              <div class="rows">${this.renderAreaRow({ area_id: 'unassigned', name: t.unassigned.name, icon: null, floor_id: null, counts: t.unassigned.counts, has_camera: false }, 'card', true)}</div>
            </section>`)
          : nothing}
      </div>
    </div>`;
  }

  /** The view choice (cards | tiles | plan) in the user menu; the plan view only when the installation shows the live plan here. */
  private registerView(): void {
    this.offView?.();
    const plan = this.prefs.planSurfaces.includes('devices') && isApi();
    if (!plan && this.layout === 'plan') this.layout = this.prefs.defaultView;
    this.offView = registerScreenView({
      id: 'devices-building-view',
      label: tr('תצוגה'),
      options: [{ value: 'cards', label: tr('כרטיסים') }, { value: 'tiles', label: tr('אריחים') }, ...(plan ? [{ value: 'plan', label: tr('תוכנית') }] : [])],
      value: () => this.layout,
      set: (v) => this.setLayout(v === 'tiles' ? 'tiles' : v === 'plan' && plan ? 'plan' : 'cards'),
      can: () => !this.lay.editing && !this.forbidden,
    });
  }

  /** K88: the plan view - the floors tree stays at the side, the selected floor's live plan fills the rest; a room tap
   * opens the area's summary (the same popover as a tree row), "פתח אזור" and "הצג על המפה" inside it. */
  /** CR-HOME-RELOAD-2436 (06:DB-1): the plan floors of the catalogue - one loader, its failure shown with a retry (the retry button calls it). */
  private async loadPlanFloors() {
    if (this.planState === 'loading') return;
    this.planState = 'loading';
    try {
      const c = await loadCatalogTree();
      this.planFloors = c.sites.flatMap((s) => (s.buildings ?? []).flatMap((b) => b.floors ?? []));
      this.planState = 'ready';
    } catch {
      this.planState = 'error';
    }
  }

  private renderPlan(t: DeviceTree, noTree = false) {
    const floors = this.planFloors.filter((f) => f.has_plan);
    const floorId = this.planFloorFor(t, floors);
    const pop = this.planPop;
    return html`<div class="split" data-layout-view="plan" data-fit=${this.fit} ?data-no-tree=${noTree}>
      ${noTree ? nothing : this.renderTreePanel(t)}
      <div class="planview" data-plan-view>
        ${floors.length > 1
          ? html`<div class="planfloors" role="group" aria-label=${tr('קומות התוכנית')} data-plan-floors>
              ${floors.map((f) => html`<button class=${f.id === floorId ? 'on' : ''} data-plan-floor=${f.id} aria-pressed=${f.id === floorId} @click=${() => { this.planFloorId = f.id; this.planPop = null; }}>${bidi(f.name)}</button>`)}
            </div>`
          : nothing}
        ${floorId
          ? html`<explore-floor-map embedded data-plan-map .floorId=${floorId} @area-open=${(e: CustomEvent<{ zone_id: string; zone_name: string; area_id: string | null; x: number; y: number }>) => this.onAreaOpen(t, e)}></explore-floor-map>`
          : this.planState === 'ready' && this.planFloors.length
            ? html`<sw-state-panel icon="building" state="empty" heading=${tr('אין תוכנית קומה')} hint=${tr('העלו תוכנית לקומה במפה כדי לראות אותה כאן.')}></sw-state-panel>`
            : this.planState === 'error'
              ? html`<sw-state-panel data-plan-state="error" state="error" heading=${tr('לא ניתן לטעון את תוכניות הקומות')} actionLabel=${tr('נסה שוב')} @action=${() => void this.loadPlanFloors()}></sw-state-panel>`
              : html`<sw-state-panel state="loading"></sw-state-panel>`}
        ${pop
          ? html`<div class="planpop" data-plan-pop style=${`left:${Math.round(pop.x)}px;top:${Math.round(pop.y)}px`}>
              <devices-bulk-menu data-plan-pop-menu scope="area" .targetId=${pop.area.area_id} .targetName=${pop.area.name} .counts=${pop.area.counts} variant="popover" align="start"
                .actions=${this.bulkAllowed && pop.area.can_bulk === true} openHref=${`#/devices/areas/${encodeURIComponent(pop.area.area_id)}`} label=${pop.area.name}>
                <span slot="trigger" class="poptrig" aria-hidden="true"></span>
              </devices-bulk-menu>
            </div>`
          : nothing}
      </div>
    </div>`;
  }

  /** The plan floor to show: the viewer's pick, else the plan floor most of the selected tree floor's areas link to,
   * else the first floor with a plan. */
  private planFloorFor(t: DeviceTree, floors: PlanFloor[]): string | null {
    if (this.planFloorId && floors.some((f) => f.id === this.planFloorId)) return this.planFloorId;
    const treeFloor = this.selected !== 'all' ? t.floors.find((f) => f.floor_id === this.selected) : null;
    const votes = new Map<string, number>();
    for (const a of treeFloor?.areas ?? t.floors.flatMap((f) => f.areas)) if (a.map?.floor_id) votes.set(a.map.floor_id, (votes.get(a.map.floor_id) ?? 0) + 1);
    const best = [...votes.entries()].sort((x, y) => y[1] - x[1])[0]?.[0];
    if (best && floors.some((f) => f.id === best)) return best;
    return floors[0]?.id ?? null;
  }

  private async onAreaOpen(t: DeviceTree, e: CustomEvent<{ zone_id: string; zone_name: string; area_id: string | null; x: number; y: number }>) {
    const { area_id: areaId, x, y } = e.detail;
    const area = areaId ? areaById(t, areaId) : undefined;
    if (!area) {
      this.planPop = null;
      return;
    }
    const host = (e.target as HTMLElement | null);
    const stage = host?.shadowRoot?.querySelector<HTMLElement>('[data-stage]') ?? host;
    const view = this.renderRoot.querySelector<HTMLElement>('[data-plan-view]');
    const sr = stage?.getBoundingClientRect();
    const vr = view?.getBoundingClientRect();
    this.planPop = { area, x: (sr && vr ? sr.left - vr.left : 0) + x, y: (sr && vr ? sr.top - vr.top : 0) + y };
    await this.updateComplete;
    this.renderRoot.querySelector<DevicesBulkMenu>('[data-plan-pop-menu]')?.showPanel();
  }

  private renderTreePanel(t: DeviceTree) {
    // the count column is always drawn (empty without lights), so the rows line up (owner 2026-09-29)
    const lit = (c: DeviceCounts) => (c.lights ? html`<span class=${classMap({ lit: true, warm: c.lights_on > 0 })} title=${tr('תאורה דולקת')}><sw-icon name="light" size=${12}></sw-icon>${ltrNum(c.lights_on)}</span>` : html`<span class="lit" aria-hidden="true"></span>`);
    const floors = this.floorsOf(t);
    const foldable = floors.filter((f) => f.areas.length);
    const allFolded = foldable.length > 0 && foldable.every((f) => this.collapsed.has(f.floor_id));
    // owner 2026-10-01: each floor folds its area rows (a chevron at the start of its row, apart from the select button);
    // the same column beside "כל המבנה" carries the fold-all / unfold-all toggle
    const chev = (folded: boolean) => html`<sw-icon class=${classMap({ chev: true, folded })} name="chevronDown" size=${14}></sw-icon>`;
    // HOME-295 (owner answer 7): more floors than the cards hold - `more` lists the first ones in full and the rest behind "עוד N קומות";
    // `tree_scroll` lists every floor and the tree scrolls inside its own panel (the page itself never scrolls)
    const max = floorCardsMax(window.innerWidth);
    const many = this.layout === 'cards' && !this.lay.editing && floors.length > max;
    const scrollTree = many && this.screen.many_floors === 'tree_scroll';
    const hideRest = many && !scrollTree && !this.treeMore && !this.treeSheet;
    const rest = hideRest ? floors.slice(max).filter((f) => f.floor_id !== this.selected) : [];
    const listed = hideRest ? floors.filter((f) => !rest.includes(f)) : floors;
    // TREE-HIDE-UNASSIGNED-2331: the row follows home.screen.tree_unassigned (always / only in the screen editor / never); the editor
    // says when it is hidden outside it and how to bring it back
    const looseHas = t.unassigned.counts.entities > 0 && (this.layout === 'cards' || this.treeSheet);
    const looseMode = this.screen.tree_unassigned;
    const loose = looseHas && treeUnassignedShown(looseMode, this.lay.editing);
    return html`<nav class="tree" aria-label=${tr('עץ המבנה')} data-devices-tree ?data-tree-scroll=${scrollTree}>
      <div class="tree-floor tree-all">
        ${foldable.length > 1
          ? html`<button type="button" class="tfold" data-tree-fold-all aria-label=${allFolded ? tr('הרחב הכל') : tr('כווץ הכל')} title=${allFolded ? tr('הרחב הכל') : tr('כווץ הכל')} @click=${() => this.toggleAllFloors(floors)}>${chev(allFolded)}</button>`
          : html`<span class="tfold" aria-hidden="true"></span>`}
        <button class=${classMap({ 'tree-row': true, nomenu: true, selected: this.selected === 'all' })} data-tree="all" aria-current=${this.selected === 'all' ? 'true' : 'false'} @click=${() => (this.selected = 'all')}>
          <sw-icon name="building" size=${15}></sw-icon><span class="nm" title=${tr('כל המבנה')}>${tr('כל המבנה')}</span>${lit(t.building)}
        </button>
      </div>
      ${repeat(
        listed,
        (f) => f.floor_id,
        (f) => {
          const folded = f.areas.length > 0 && this.collapsed.has(f.floor_id);
          return html`<div class="tree-group" data-tree-floor=${f.floor_id} data-folded=${String(folded)}>
          <div class="tree-floor">
            ${f.areas.length
              ? html`<button type="button" class="tfold" data-tree-fold=${f.floor_id} aria-expanded=${String(!folded)} aria-label=${folded ? tr('הרחב קומה') : tr('כווץ קומה')} title=${folded ? tr('הרחב קומה') : tr('כווץ קומה')} @click=${() => this.setCollapsed(f.floor_id, !folded)}>${chev(folded)}</button>`
              : html`<span class="tfold" aria-hidden="true"></span>`}
            <button class=${classMap({ 'tree-row': true, nomenu: !((this.bulkAllowed && f.can_bulk) || f.can_rename), selected: this.selected === f.floor_id && !this.sub })} data-tree-select=${f.floor_id} aria-current=${this.selected === f.floor_id && !this.sub ? 'true' : 'false'} @click=${() => this.pick(f.floor_id)}>
              <sw-icon name="floor" size=${14}></sw-icon><span class="nm" title=${f.name}>${bidi(f.name)}</span>${lit(f.counts)}
            </button>
            ${(this.bulkAllowed && f.can_bulk) || f.can_rename
              ? html`<devices-bulk-menu scope="floor" .targetId=${f.floor_id} .targetName=${f.name} .counts=${f.counts} variant="menu" .actions=${this.bulkAllowed && f.can_bulk === true} .rename=${f.can_rename ? 'floor' : ''} @place-rename=${this.onRename} label=${tr('פעולות לקומה')} data-bulk-floor=${f.floor_id}></devices-bulk-menu>`
              : nothing}
          </div>
          ${folded ? nothing : html`<div class="tree-areas">${this.renderTreeRooms(f)}</div>`}
        </div>`;
        },
      )}
      ${rest.length ? html`<button type="button" class="tree-more" data-tree-more=${rest.length} aria-expanded="false" @click=${() => (this.treeMore = true)}><sw-icon name="floor" size=${14}></sw-icon>${hs('moreFloors', { n: rest.length })}</button>` : nothing}
      ${loose
        ? looseRow({
            name: t.unassigned.name,
            count: t.unassigned.counts.entities,
            menu: this.infoCanEdit && !this.lay.editing && looseMode === 'always',
            menuOpen: this.looseMenu,
            onOpen: (e: MouseEvent) => this.onAreaLink(e, 'unassigned'),
            onMenu: (open) => (this.looseMenu = open),
            onHide: () => void this.setTreeUnassigned('editing', true),
          })
        : nothing}
      ${looseHas && this.lay.editing ? looseHint(looseMode, this.screenDraft ? () => this.draftTreeUnassigned('always') : null) : nothing}
    </nav>`;
  }

  /** TREE-HIDE-UNASSIGNED-2331: "הסתר מהעץ" on the row (undoable) and its "בטל": one key of home.screen, saved at once (PATCH /settings,
   * system.configure, audited; the demo keeps it in memory). Shown at once; a refused save puts the previous choice back. */
  private async setTreeUnassigned(mode: TreeUnassigned, undoable: boolean): Promise<void> {
    this.looseMenu = false;
    const from = this.screenSite;
    const prev = from.tree_unassigned;
    if (mode === prev) return;
    const to: HomeScreenOptions = { ...from, tree_unassigned: mode };
    this.screenSite = to;
    try {
      if (isApi()) this.screenSite = await saveHomeScreen(from, to);
      this.showLooseNote(undoable ? { kind: 'hidden', prev } : null);
      if (undoable) {
        await this.updateComplete;
        this.renderRoot.querySelector<HTMLElement>('[data-tree-unassigned-undo]')?.focus(); // the row it was on is gone
      }
    } catch {
      this.screenSite = from;
      this.showLooseNote({ kind: 'failed', prev });
    }
  }

  private showLooseNote(n: LooseNotice | null) {
    window.clearTimeout(this.looseTimer);
    this.looseNote = n;
    if (n) this.looseTimer = window.setTimeout(() => (this.looseNote = null), 8000);
  }

  private undoLoose = () => {
    const n = this.looseNote;
    this.showLooseNote(null);
    if (n?.kind === 'hidden') void this.setTreeUnassigned(n.prev, false);
  };

  /** The screen editor's "הצג תמיד": the draft only (saved with "שמור", like every option of the editor). */
  private draftTreeUnassigned(mode: TreeUnassigned) {
    if (this.screenDraft) this.screenDraft = { ...this.screenDraft, screen: { ...this.screenDraft.screen, tree_unassigned: mode } };
  }

  /** FLOOR-SUBAREAS-2850: a floor's rooms in the tree: its sub-areas, closed until the person opens one, then the rooms in none. */
  private renderTreeRooms(f: DeviceFloor) {
    const rows = (areas: DeviceArea[]) => repeat(areas, (a) => a.area_id, (a) => this.renderAreaRow(a, 'tree'));
    const g = groupRooms(f.areas, f.sub_areas);
    if (!g) return rows(f.areas);
    return html`${repeat(g.subs, (x) => x.sub.sub_area_id, ({ sub, areas }) => {
      const id = sub.sub_area_id;
      const open = this.openSubs.has(id);
      const on = this.selected === f.floor_id && this.sub === id;
      const fold = open ? trs('כווץ {name}', { name: sub.name }) : trs('הרחב {name}', { name: sub.name });
      return html`<div class="tree-floor tree-sub" data-tree-sub=${id}>
          <button type="button" class="tfold" data-tree-sub-fold=${id} aria-expanded=${String(open)} aria-label=${fold} title=${fold} @click=${() => this.toggleSub(id)}><sw-icon class=${classMap({ chev: true, folded: !open })} name="chevronDown" size=${14}></sw-icon></button>
          <button type="button" class=${classMap({ 'tree-row': true, nomenu: !sub.can_rename, selected: on })} data-tree-select=${id} aria-current=${on ? 'true' : 'false'} @click=${() => this.pick(f.floor_id, id)}>${this.renderSubDot(areas)}<span class="nm" title=${sub.name}>${bidi(sub.name)}</span><span class="rn">${trs('{n} חדרים', { n: areas.length })}</span>${this.renderSubLit(areas)}</button>
          ${sub.can_rename ? html`<devices-bulk-menu scope="area" .targetId=${id} .targetName=${sub.name} variant="menu" .actions=${false} rename="sub_area" @place-rename=${this.onRename} label=${trn('פעולות לתת אזור')} data-sub-menu=${id}></devices-bulk-menu>` : nothing}
        </div>
        ${open ? html`<div class="tree-areas tree-deep">${rows(areas)}</div>` : nothing}`;
    })}${g.loose.length ? html`<div class="sub-none" data-tree-sub-none>${trs('בלי תת אזור')}</div><div class="tree-areas tree-deep">${rows(g.loose)}</div>` : nothing}`;
  }

  private renderSubLit(areas: DeviceArea[]) {
    const c = sumCounts(areas.map((a) => a.counts));
    return c.lights ? html`<span class=${classMap({ lit: true, warm: c.lights_on > 0 })} title=${trs('תאורה דולקת')}><sw-icon name="light" size=${12}></sw-icon>${ltrNum(c.lights_on)}</span>` : html`<span class="lit" aria-hidden="true"></span>`;
  }

  /** SUBAREA-STATE-2860: something in the sub-area is on: the dot of a room's row, for all its kinds and not for the lights alone. */
  private renderSubDot(areas: DeviceArea[]) {
    return html`<span class=${classMap({ 'sub-dot': true, on: areas.some((a) => anythingOn(a.counts)) })} data-sub-on=${String(areas.some((a) => anythingOn(a.counts)))}></span>`;
  }

  /** How many are on out of how many, kind by kind: the same kinds and the same order as the chips of the floor's header. */
  private renderSubCounts(areas: DeviceArea[]) {
    const pills = this.floorPills(sumCounts(areas.map((a) => a.counts))).filter((p) => PILL_KIND[p.key] && p.on !== null);
    return pills.length ? html`<span class="sub-counts">${pills.map((p) => html`<span class=${classMap({ lit: true, warm: p.warm })} data-sub-count=${p.key} title=${p.label}><sw-icon .name=${p.icon} size=${12}></sw-icon><span class="sr">${p.label} </span>${ltrNum(`${p.on}/${p.total}`)}</span>`)}</span>` : nothing;
  }

  /** A sub-area as one row of the card or of the tiles; a press opens or closes it. */
  private renderSubHead(sub: FloorSubArea, areas: DeviceArea[], open: boolean) {
    return html`<button type="button" class="arow sub-head" data-card-sub=${sub.sub_area_id} aria-expanded=${String(open)} @click=${() => this.toggleSub(sub.sub_area_id)}><sw-icon class=${classMap({ chev: true, folded: !open })} name="chevronDown" size=${14}></sw-icon>${this.renderSubDot(areas)}<span class="sub-name"><span class="nm" title=${sub.name}>${bidi(sub.name)}</span><span class="rn">${trs('{n} חדרים', { n: areas.length })}</span></span>${this.renderSubCounts(areas)}</button>`;
  }

  /** The same division inside the floor's card. */
  private renderCardRooms(f: DeviceFloor) {
    const rows = (areas: DeviceArea[]) => repeat(areas, (a) => a.area_id, (a) => this.renderAreaRow(a, 'card'));
    if (this.partOf(f.floor_id)) return html`<div class="sub-rooms">${rows(f.areas)}</div>`;
    const g = groupRooms(f.areas, f.sub_areas);
    if (!g) return rows(f.areas);
    return html`${repeat(g.subs, (x) => x.sub.sub_area_id, ({ sub, areas }) => {
      const open = this.openSubs.has(sub.sub_area_id);
      return html`${this.renderSubHead(sub, areas, open)}${open ? html`<div class="sub-rooms">${rows(areas)}</div>` : nothing}`;
    })}${g.loose.length ? html`<div class="sub-none">${trs('בלי תת אזור')}</div><div class="sub-rooms">${rows(g.loose)}</div>` : nothing}`;
  }

  /** The name of the picked sub-area beside the name of its floor. */
  private renderSubOf(p: FloorPart | null) {
    return p ? html`<span class="sub-of" data-sub-of=${p.sub.sub_area_id}><sw-icon name="chevron" size=${12}></sw-icon>${bidi(p.sub.name)}</span>` : nothing;
  }

  private renderFloorCard(whole: DeviceFloor) {
    const part = this.partOf(whole.floor_id);
    const f = part?.floor ?? whole; // the card's figures follow what it lists
    const wide = this.selected === f.floor_id && !!whole.sub_areas?.length;
    const c = f.counts;
    const it = this.lay.item(`floor:${f.floor_id}`); // CR-007 6b: the layout's own title and icon
    return html`<section class="fcard" ?data-divided=${wide} data-floor-card=${f.floor_id} data-lay-key=${`floor:${f.floor_id}`}>
      <header>
        <div class="fh-top">
          ${it?.icon ? html`<sw-icon class="lay-title-icon" .name=${it.icon} size=${16}></sw-icon>` : nothing}
          <h2 class=${part ? 'of-part' : nothing}><button type="button" class="ftitle" data-floor-title=${f.floor_id} data-lines=${this.floorTitleLines} aria-current=${this.selected === f.floor_id && !part ? 'true' : 'false'} title=${tr('{titleOf} · פתח קומה', { titleOf: titleOf(it, f.name) })} @click=${() => this.pick(f.floor_id)}>${bidi(titleOf(it, f.name))}</button>${this.renderSubOf(part)}</h2>
          ${this.bulkAllowed && f.can_bulk ? this.renderFloorOff(f) : nothing}
        </div>
        <div class="fh-chips">
          ${c.lights && this.hasFloorItem('lights') ? html`<button type="button" class=${classMap({ lit: true, chip: true, warm: c.lights_on > 0 })} data-lit=${c.lights_on} data-floor-chip="lights" aria-haspopup="dialog" aria-expanded=${String(this.isOpen('lights', 'floor', f.floor_id))} title=${tr('תאורה · {name}', { name: f.name })} @click=${() => this.openPanel('lights', 'floor', f.floor_id)}><sw-icon name="light" size=${13}></sw-icon>${tr('{ltrNum} דולקות מתוך {ltrNum2}', { ltrNum: ltrNum(c.lights_on), ltrNum2: ltrNum(c.lights) })}</button>` : nothing}
          <span class="fchips" data-floor-chips=${f.floor_id}>${this.renderFloorChips(f, 12, true)}</span>
        </div>
      </header>
      <div class="rows">
        ${f.areas.length ? this.renderCardRooms(f) : html`<div class="arow empty">${tr('אין אזורים בקומה')}</div>`}
      </div>
      ${this.selected !== f.floor_id
        ? html`<footer><sw-button size="sm" icon="floor" data-open-floor=${f.floor_id} @click=${() => this.pick(f.floor_id)}>${tr('פתח קומה')}</sw-button></footer>`
        : html`<footer><sw-button size="sm" variant="ghost" data-open-floor="all" @click=${() => (this.selected = 'all')}>${tr('כל המבנה')}</sw-button>${this.renderCardRename(whole, part?.sub)}</footer>`}
    </section>`;
  }

  /** The open card names what it shows: the floor, or the sub-area that is picked in it. */
  private renderCardRename(f: DeviceFloor, sub?: FloorSubArea) {
    if (!(sub ?? f).can_rename) return nothing;
    const id = sub?.sub_area_id ?? f.floor_id;
    return html`<sw-button size="sm" variant="ghost" icon="edit" data-card-rename=${id} @click=${() => void this.askName(sub ? 'sub_area' : 'floor', id)}>${trn('שינוי שם')}</sw-button>`;
  }

  /** What sits after an area's name on its row (release 0.1.149): the indicators of the installation's / the user's list, on ONE line
   * - a phone shows at most three, a wider screen six - and the rest as "+N"; a tap anywhere on the row opens the area. */
  private renderIndicators(a: DeviceArea) {
    const c = a.counts;
    if (c.entities === 0) return html`<span class="ind none" data-area-indicators="">${tr('אין התקנים')}</span>`;
    const list = areaIndicators(a, this.rows.area);
    const { shown, hidden } = splitRow(list, this.isPhone ? ROW_MAX_PHONE : ROW_MAX_WIDE);
    // AREA-HONEST-COUNT-2540: an indicator whose state is not known (an offline lock, an unreadable panel) is grey and says so (data-ind-unknown)
    const one = (i: Indicator) => html`<span class=${classMap({ i: true, warm: i.warm, dim: i.dim, heat: i.icon === 'flame' })} data-ind=${i.id} ?data-ind-unknown=${i.unknown === true} title=${i.title}><sw-icon name=${i.icon} size=${14}></sw-icon>${i.text ? html`<span class="t">${i.text}</span>` : nothing}</span>`;
    return html`<span class="ind" data-area-indicators=${list.map((i) => i.id).join(' ')}>${shown.map(one)}${hidden.length ? html`<span class="i more" data-ind-more=${hidden.length} title=${hidden.map((i) => i.title).join(' · ')}>${ltrNum(`+${hidden.length}`)}</span>` : nothing}</span>`;
  }

  /** One area as a row (tree panel or floor card): a link into the area, with the area popover as its hover / focus
   * summary and its "⋯" (owner feedback 2026-09-29); the tree row also carries a hover "כבה אזור" for a bulk holder.
   * The unassigned bucket is a plain link to its screen (it is not an area). */
  private renderAreaRow(a: DeviceArea, where: 'tree' | 'card', unassigned = false) {
    const c = a.counts;
    const on = anythingOn(c);
    const href = `#/devices/areas/${encodeURIComponent(a.area_id)}`;
    const bulk = !unassigned && this.bulkAllowed && a.can_bulk === true;
    const pills = this.pillsShown(c);
    // the bubble skin: the state dot is a hue ring with the area's icon (decoration only; the lit halo says something is on)
    const bubble = this.skin.bubble;
    const it = bubble ? this.lay.item(`area:${a.area_id}`) : undefined;
    const dot = html`<span class=${classMap({ sdot: true, on })}>${bubble ? html`<sw-icon .name=${it?.icon ?? (unassigned ? 'help' : 'home')} size=${where === 'tree' ? 12 : 18}></sw-icon>` : nothing}</span>`;
    const hueStyle = bubble && !unassigned ? `--h:var(--sw-hue-${hueOf(a.area_id)})` : '';
    // HOME-295 (owner answer 2): the cards-mode row carries the area's first two quick actions (row_actions = quick) - the room
    // temperature, the alarm text or the time of the last values before them; `indicators` keeps the row of 0.1.149
    const quickRow = where === 'card' && !unassigned && this.screen.row_actions === 'quick';
    const bad = !unassigned && c.alarm === 'triggered';
    const mid = bad
      ? html`<span class="btx" data-area-alert>${hs('alarmTriggered')}</span>`
      : this.offline
        ? html`<span class="tm" data-area-stale title=${this.lastOkTime()}>${this.lastOkTime()}</span>`
        : showRoomTemp(a, this.screen.tile_climate)
          ? html`<span class="tm" data-area-temp title=${`${(a.temperature as number).toFixed(1)}°`}>${ltrNum(`${(a.temperature as number).toFixed(1)}°`)}</span>`
          : nothing;
    const body =
      where === 'tree'
        ? html`${dot}<span class="nm" dir="auto" title=${a.name}>${bidi(a.name)}</span>${c.lights ? html`<span class=${classMap({ lit: true, warm: c.lights_on > 0 })} title=${tr('תאורה דולקת')}><sw-icon name="light" size=${12}></sw-icon>${ltrNum(c.lights_on)}</span>` : html`<span class="lit" aria-hidden="true"></span>`}`
        : quickRow
          ? html`${dot}<span class="nm" dir="auto" title=${a.name}>${bidi(a.name)}</span>${mid}`
          : html`${dot}<span class="nm" title=${a.name}>${bidi(a.name)}</span>${this.renderIndicators(a)}`;
    const attrs = { area: a.area_id, on: String(on), counts: countsAttr(pills) };
    // A11Y-NEW-2550: the link's own name replaces its content, so the grey "N לא ידוע" of an unknown lock / alarm (AREA-HONEST-COUNT-2540)
    // was never read; the row's name now says it with the indicator's own title, when the row draws its indicators
    const unknownSaid = where === 'card' && !quickRow && c.entities > 0 ? areaIndicators(a, this.rows.area).filter((i) => i.unknown).map((i) => i.title).join(' · ') : '';
    // A11Y-FOLLOWUPS-2560: the link is named by its own content (WCAG 2.5.3: the visible name and counts are in the accessible name), followed by
    // a visually hidden tail that says what the bare numbers are and where the link goes; it replaces the old aria-label, which left the counts out
    const spoken = unknownSaid ? tr('· {entities} התקנים · {unknown} · כניסה לאזור', { entities: c.entities, unknown: unknownSaid }) : tr('· {entities} התקנים · כניסה לאזור', { entities: c.entities });
    if (unassigned) {
      return html`<a class=${where === 'tree' ? 'tree-row' : 'arow'} href=${href} data-area-row=${attrs.area} data-on=${attrs.on} data-counts=${attrs.counts} style="text-decoration:none">${body}</a>`;
    }
    const menu = html`<devices-bulk-menu block hover scope="area" .targetId=${a.area_id} .targetName=${a.name} .counts=${c} variant="popover" align="start" .actions=${bulk} .rename=${a.can_rename ? 'area' : ''} @place-rename=${this.onRename} openHref=${href} mapHref=${mapHrefForArea(a.map) ?? ''} label=${tr('סיכום האזור')}
        data-tree-area=${where === 'tree' ? a.area_id : nothing} data-card-area=${where === 'card' ? a.area_id : nothing}>
        <a slot="trigger" class=${where === 'tree' ? 'tree-row' : 'arow'} href=${href} data-area-row=${attrs.area} data-on=${attrs.on} data-counts=${attrs.counts} style=${hueStyle || nothing} @click=${(e: MouseEvent) => this.onAreaLink(e, a.area_id)}>${body}<span class="sr">${spoken}</span></a>
      </devices-bulk-menu>`;
    if (quickRow) {
      return html`<div class="arow-q" data-area-quick-row=${a.area_id} ?data-lit=${on && !this.offline && !bad} ?data-bad=${bad}>${menu}${this.renderQuick(a, rowQuickMax(window.innerWidth), true)}</div>`;
    }
    if (where === 'card') return menu;
    return html`<div class="tree-area">
      ${menu}
      ${bulk
        ? html`<span class="quick"><sw-button size="sm" variant="ghost" icon="bolt" data-quick-off=${a.area_id} label=${tr('כבה אזור: {name}', { name: a.name })} @click=${() => void this.dialog?.show({ scope: 'area', id: a.area_id, name: a.name, kind: 'all_off' })}>${tr('כבה אזור')}</sw-button></span>`
        : nothing}
    </div>`;
  }

  /** The building's summary tiles. Owner 2026-09-29: each is a real button (aria-expanded) opening the tiles' panel for
   * its kind across the building, in the installation's tile shape (ui.tile_layout: cards or compact). */
  private renderKpis(c: DeviceCounts, hideAlarm = false) {
    // owner notes 2026-09-30: small rectangles with the icon at the END of the text (the left side in Hebrew) - the
    // installation's tile shape only decides whether an explicit "כרטיסים" (tall cards) is kept
    void this.tiles.layout; // the controller re-renders this screen when the tile shape changes
    const layout = effectiveTileSetting() === 'cards' ? 'cards' : 'compact';
    const open = (kind: TileKind) => () => this.openPanel(kind);
    // owner feedback 2026-09-29: a domain the installation has nothing of is not a counter at all (no "0/0 אין במבנה")
    // POLISH-295: "5 / 12" reads as a count of a total (spaced, tabular), and a counter that has something on takes its kind's colour -
    // light, switches and screens warm, cooling cool, heating amber; everything else keeps the live green
    const stale = this.offline; // HOME-295: no connection - the counters show a dash, never an old number as if current
    const kpi = (label: string, on: number, total: number, icon: IconName, kind: TileKind, warm = true) =>
      !total
        ? nothing
        : html`<sw-kpi tag=${this.kpiTag} data-kpi=${label} data-tile-kind=${kind} data-value=${`${on}/${total}`} label=${label} value=${stale ? '–' : `${on} / ${total}`} .icon=${icon} tone=${warm && on > 0 && !stale ? 'live' : 'neutral'} layout=${layout} icon-end action ?expanded=${this.isOpen(kind)} hint=${tr('הצג ושלוט')} @click=${open(kind)}></sw-kpi>`;
    // HOME-295 (owner answer 3): the tiles shown are the administrator's choice (or the user's, when the installation lets users choose),
    // in the chosen order; every kind the site has by default. Sensors and cameras are counts (no panel behind them).
    const off = this.offline;
    const count = (label: string, total: number, icon: IconName, kind: string) =>
      html`<sw-kpi tag=${this.kpiTag} data-kpi=${label} data-tile-kind=${kind} data-value=${String(total)} label=${label} value=${off ? '–' : String(total)} .icon=${icon} tone="neutral" layout=${layout} icon-end></sw-kpi>`;
    const one: Record<SummaryKind, () => unknown> = {
      lights: () => kpi(tr('תאורה דולקת'), c.lights_on, c.lights, 'light', 'lights'),
      switches: () => kpi(tr('מתגים פעילים'), c.switches_on, c.switches, 'bolt', 'switches'),
      covers: () => kpi(tr('תריסים פתוחים'), c.covers_open, c.covers, 'layers', 'covers'),
      climate: () => kpi(tr('מיזוג פעיל'), c.climate_active, c.climate, 'snow', 'climate'),
      heating: () => kpi(tr('חימום פעיל'), c.heating_active, c.heating, 'flame', 'heating'),
      media: () => kpi(tr('מסכים דולקים'), c.media_on, c.media, 'play', 'media'),
      locks: () => html`<sw-kpi tag=${this.kpiTag} data-kpi=${'נעולים' /* i18n-keep: identifier, selected by tests and styles */} data-tile-kind="locks" data-value=${`${c.locks_locked}/${c.locks}`} label=${tr('מנעולים נעולים')} value=${`${c.locks_locked} / ${c.locks}`} icon="lock" tone=${lockKpi(c).tone} detail=${lockKpi(c).detail} layout=${layout} icon-end action ?expanded=${this.isOpen('locks')} hint=${tr('הצג ושלוט')} @click=${open('locks')}></sw-kpi>`,
      sensors: () => count(tr('חיישנים'), c.sensors, 'sensor', 'sensors'),
      cameras: () => count(tr('מצלמות'), c.cameras, 'camera', 'cameras'),
      alarm: () => (c.alarm && !hideAlarm ? html`<sw-kpi tag=${this.kpiTag} data-kpi=${'אזעקה' /* i18n-keep: identifier, selected by tests and styles */} data-tile-kind="alarm" label=${tr('אזעקה')} value=${ALARM_HE[c.alarm] ?? c.alarm} icon="shield" tone=${alarmTone(c.alarm)} layout=${layout} icon-end action ?expanded=${this.isOpen('alarm')} hint=${tr('הצג')} @click=${open('alarm')}></sw-kpi>` : nothing),
    };
    const kinds = summaryKindsShown(this.screen, c);
    // (one row on a control screen: the chosen tiles share it - the mockup)
    return html`<div class="kpis" data-kpis data-summary=${kinds.join(' ')} style=${`--kn:${Math.max(1, kinds.length)};--kh:${Math.max(1, Math.ceil(kinds.length / 2))}`}>${kinds.map((k) => one[k]())}</div>`;
  }

  /** A floor's count pills as buttons (owner 2026-09-29): each opens the tiles' panel for its kind on that floor;
   * cameras and sensors stay plain counts. */
  private renderFloorChips(f: DeviceFloor, size: number, card = false) {
    // the floor card (owner 2026-09-29): switches / covers / climate / locks / screens next to its own lights count
    // (the card's lit count is the lights chip), icon + number only - the words in the tooltip and the aria-label
    const pills = this.floorPills(f.counts).filter((p) => !card || (p.key !== 'lights' && PILL_KIND[p.key]));
    const chip = (kind: TileKind | undefined, key: string, icon: IconName, text: string, title: string, warm: boolean) =>
      kind
        ? html`<button type="button" class=${classMap({ chip: true, warm })} data-floor-chip=${kind} aria-haspopup="dialog" aria-expanded=${String(this.isOpen(kind, 'floor', f.floor_id))} title=${`${title} · ${f.name}`} aria-label=${`${title}: ${text} · ${f.name}`} @click=${() => this.openPanel(kind, 'floor', f.floor_id)}><sw-icon .name=${icon} size=${size}></sw-icon>${text}</button>`
        : html`<span class=${classMap({ chip: true, warm })} data-floor-count=${key} title=${title}><sw-icon .name=${icon} size=${size}></sw-icon>${text}</span>`;
    return html`${pills.map((p) => chip(PILL_KIND[p.key], p.key, p.icon, p.on === null ? String(p.total) : `${p.on}/${p.total}`, p.label, p.warm))}
      ${f.counts.alarm && !card ? chip('alarm', 'alarm', 'shield', ALARM_HE[f.counts.alarm] ?? f.counts.alarm, tr('אזעקה'), alarmWarm(f.counts.alarm)) : nothing}`;
  }

  /** FLOOR-SUBAREAS-2850: the rooms whose tiles were not hidden, in the order that was set for the floor (its layout), inside their sub-area; without one
   * they come by their number. The layout editor always works on the whole floor. */
  private shownTiles(f: DeviceFloor, areas: DeviceArea[]): DeviceArea[] {
    const id = (a: DeviceArea) => `area:${a.area_id}`;
    if (!this.lay.gridOn(`areas:${f.floor_id}`)) return areas;
    const at = new Map(this.lay.placesOf(areas.map(id)).sort((a, b) => a.y - b.y || a.x - b.x).map((p, i) => [p.key, i]));
    const last = areas.length;
    return areas.filter((a) => !this.lay.isRemoved(id(a)) && !this.lay.item(id(a))?.hidden).sort((a, b) => (at.get(id(a)) ?? last) - (at.get(id(b)) ?? last));
  }

  private renderSubTiles(shown: DeviceArea[]) {
    const id = (a: DeviceArea) => `area:${a.area_id}`;
    return html`<div class="areas">${repeat(shown, (a) => a.area_id, (a) => {
      const it = this.lay.item(id(a));
      return it ? html`<div class="lay-item" data-lay-bg=${it.bg ?? nothing} data-lay-border=${it.border ?? nothing} data-lay-text=${it.text !== 'md' ? it.text : nothing}>${this.renderTile(a)}</div>` : this.renderTile(a);
    })}</div>`;
  }

  private renderFloorTiles(f: DeviceFloor) {
    if (!this.lay.editing && !this.wholeFloors) {
      if (this.partOf(f.floor_id)) return this.renderSubTiles(this.shownTiles(f, f.areas));
      const g = groupRooms(f.areas, f.sub_areas);
      if (g) {
        // the row of a sub-area counts what it opens: the tiles that were not hidden
        const subs = g.subs.map(({ sub, areas }) => ({ sub, areas: this.shownTiles(f, areas) })).filter((x) => x.areas.length);
        const loose = this.shownTiles(f, g.loose);
        return html`${repeat(subs, (x) => x.sub.sub_area_id, ({ sub, areas }) => {
          const open = this.openSubs.has(sub.sub_area_id);
          return html`<div class="tile-sub" data-tile-sub=${sub.sub_area_id}>${this.renderSubHead(sub, areas, open)}${open ? this.renderSubTiles(areas) : nothing}</div>`;
        })}${loose.length ? html`<div class="tile-sub" data-tile-sub="none"><h3>${trs('בלי תת אזור')}</h3>${this.renderSubTiles(loose)}</div>` : nothing}`;
      }
    }
    return this.renderAreasGrid(`areas:${f.floor_id}`, html`${repeat(f.areas, (a) => a.area_id, (a) => this.lay.wrap(`area:${a.area_id}`, this.renderTile(a)))}`);
  }

  private renderFloor(whole: DeviceFloor) {
    const part = this.partOf(whole.floor_id);
    const f = part?.floor ?? whole;
    return html`<section class=${classMap({ floor: true, laid: this.lay.gridOn(`areas:${f.floor_id}`) })} style=${`--n:${Math.min(4, Math.max(1, f.areas.length))}`} data-floor=${f.floor_id}>
      <div class="floor-head">
        <h2>${bidi(f.name)}${this.renderSubOf(part)}</h2>
        ${f.level !== null && f.floor_id !== 'none' ? html`<span class="level">${tr('מפלס {ltrNum}', { ltrNum: ltrNum(f.level) })}</span>` : nothing}
        <span class="level">${tr('{areasCount} אזורים', { areasCount: f.areas.length })}</span>
        ${this.bulkAllowed && f.can_bulk
          ? html`<devices-bulk-menu scope="floor" .targetId=${f.floor_id} .targetName=${f.name} .counts=${f.counts} variant="menu" align="start" label=${tr('פעולות לקומה')} data-bulk-floor=${f.floor_id}></devices-bulk-menu>`
          : nothing}
        <div class="floor-sum" data-floor-sum=${f.floor_id}>${this.renderFloorChips(f, 13)}</div>
      </div>
      ${this.renderFloorTiles(f)}
    </section>`;
  }

  /** A floor's area tiles: the automatic grid, or (CR-007 6b) the laid-out one. */
  private renderAreasGrid(id: string, content: unknown) {
    const g = this.gridAttrs(id);
    return html`<div class=${classMap({ areas: true, 'lay-grid': g.on })} data-lay-grid=${id} data-lay-cols=${g.cols} ?data-lay-phone-preview=${g.phone}>${content}</div>`;
  }

  // ---------------------------------------------------------------------------------- HOME-295: the new pieces of the approved mockup

  /** When the values on screen were last read (the live controller's last good read, else the last HA event), as HH:MM. */
  private lastOkTime(): string {
    if (!isApi()) return timeText(new Date(Date.now() - 4 * 60_000));
    const at = this.live.lastOkAt() ?? (this.sync?.last_event_at ? new Date(this.sync.last_event_at).getTime() : null);
    return at ? timeText(new Date(at)) : '–';
  }

  /** An area link (AREAPOPUP-297): the press opens the quick-control pop-up - a phone's bottom sheet (phone_area = sheet), the desktop's side
   * drawer or pop-up (desktop_area) - growing out of the pressed element; otherwise (the "screen" choices, a modifier key) the link navigates. */
  private onAreaLink(e: MouseEvent, id: string) {
    if (this.lay.editing || e.defaultPrevented || e.metaKey || e.ctrlKey || e.button !== 0) return;
    const mode = pressTarget(this.isPhone, this.screen.phone_area, this.screen.desktop_area);
    if (mode === 'screen') return;
    const found = this.findArea(id);
    if (!found) return;
    e.preventDefault();
    const el = (e.currentTarget as HTMLElement | null) ?? (e.target as HTMLElement | null);
    const r = el?.getBoundingClientRect();
    this.treeSheet = false;
    this.openQuick(found.area, found.floorName, mode, r ? { x: r.left, y: r.top, w: r.width, h: r.height } : null);
  }

  private findArea(id: string): { area: DeviceArea; floorName: string } | null {
    for (const f of this.tree?.floors ?? []) for (const a of f.areas) if (a.area_id === id) return { area: a, floorName: f.floor_id === 'none' ? '' : f.name };
    return null;
  }

  private openQuick(area: DeviceArea, floorName: string, mode: QuickMode, origin: Box | null) {
    this.quick = { area, floorName, mode, origin };
  }

  private openArea(a: { area_id: string; name: string }) {
    const mode = pressTarget(this.isPhone, this.screen.phone_area, this.screen.desktop_area);
    const found = mode === 'screen' ? null : this.findArea(a.area_id);
    if (found && mode !== 'screen') this.openQuick(found.area, found.floorName, mode, null);
    else location.hash = `#/devices/areas/${encodeURIComponent(a.area_id)}`;
  }

  /** The pop-up's group action: the same confirmation dialog as the tiles and the tree (the server authorises it again). */
  private onQuickBulk(e: CustomEvent<{ kind: BulkKind; position?: number; area: DeviceArea }>) {
    const { kind, position, area } = e.detail;
    if (!this.bulkAllowed || area.can_bulk !== true) return;
    void this.dialog?.show({ scope: 'area', id: area.area_id, name: area.name, kind, position });
  }

  /** A quick action pressed: a bulk action through the confirmation dialog (the server authorises it again) - or, for a viewer without
   * the bulk permission there / an action that has no bulk form (turning an air conditioner on), the area itself. */
  private onQuickAct(e: Event, a: DeviceArea, kind: BulkKind | null) {
    e.preventDefault();
    e.stopPropagation();
    this.coverMenu = '';
    if (this.lay.editing || this.offline) return;
    if (kind && this.bulkAllowed && a.can_bulk === true) void this.dialog?.show({ scope: 'area', id: a.area_id, name: a.name, kind });
    else this.openArea(a);
  }

  /** The quick actions of one area: ONE builder for the tile (tiles view) and the row (cards view, `small`). */
  private renderQuick(a: DeviceArea, max: number, small: boolean) {
    const kinds = areaQuick(this.screen, a, max);
    if (!kinds.length) return nothing;
    return html`<span class=${classMap({ qa: true, sm: small })} data-quick=${a.area_id} data-quick-kinds=${kinds.join(' ')}>${kinds.map((k) => this.quickButton(a, k, small))}</span>`;
  }

  private quickButton(a: DeviceArea, k: QuickKind, small: boolean) {
    const c = a.counts;
    const sz = small ? 13 : 15;
    const off = this.offline;
    const label = (what: string) => `${what} · ${a.name}`;
    if (k === 'lights') {
      const on = c.lights_on > 0;
      return html`<button type="button" class="qb l" data-quick-kind="lights" aria-pressed=${String(on && !off)} ?disabled=${off} aria-label=${label(hs('qLights'))} title=${label(hs('qLights'))} @click=${(e: Event) => this.onQuickAct(e, a, on ? 'lights_off' : 'lights_on')}><sw-icon name="light" size=${sz}></sw-icon>${ltrNum(`${c.lights_on}/${c.lights}`)}</button>`;
    }
    if (k === 'switches') {
      const on = c.switches_on > 0;
      return html`<button type="button" class="qb s" data-quick-kind="switches" aria-pressed=${String(on && !off)} ?disabled=${off} aria-label=${label(hs('qSwitches'))} title=${label(hs('qSwitches'))} @click=${(e: Event) => this.onQuickAct(e, a, on ? 'switches_off' : 'switches_on')}><sw-icon name="bolt" size=${sz}></sw-icon>${ltrNum(`${c.switches_on}/${c.switches}`)}</button>`;
    }
    if (k === 'climate') {
      const q = climateQuick(a, this.screen.tile_climate);
      const text = q.label === 'off' ? hs('climateOff') : q.label === 'on' ? hs('climateOn') : ltrNum(`${Math.round(q.target as number)}°`);
      return html`<button type="button" class=${classMap({ qb: true, c: !q.heat, h: q.heat })} data-quick-kind="climate" aria-pressed=${String(q.on && !off)} ?disabled=${off} aria-label=${label(hs('qClimate'))} title=${label(hs('qClimate'))} @click=${(e: Event) => this.onQuickAct(e, a, q.on ? 'climate_off' : null)}><sw-icon name=${q.heat ? 'flame' : 'snow'} size=${sz}></sw-icon>${text}</button>`;
    }
    // covers: a count that offers open / stop / close (pct), or the two direct buttons (buttons)
    if (this.screen.tile_blinds === 'buttons') {
      return html`<button type="button" class="qb ico" data-quick-kind="covers_open" ?disabled=${off} aria-label=${label(hs('openBlinds'))} title=${label(hs('openBlinds'))} @click=${(e: Event) => this.onQuickAct(e, a, 'covers_open')}><sw-icon name="arrowUp" size=${sz}></sw-icon></button><button type="button" class="qb ico" data-quick-kind="covers_close" ?disabled=${off} aria-label=${label(hs('closeBlinds'))} title=${label(hs('closeBlinds'))} @click=${(e: Event) => this.onQuickAct(e, a, 'covers_close')}><sw-icon name="arrowDown" size=${sz}></sw-icon></button>`;
    }
    const open = this.coverMenu === a.area_id;
    return html`<button type="button" class="qb" data-quick-kind="covers" aria-expanded=${String(open)} ?disabled=${off} aria-label=${label(hs('qCovers'))} title=${label(hs('qCovers'))} @click=${(e: Event) => { e.preventDefault(); e.stopPropagation(); this.coverMenu = open ? '' : a.area_id; }}><sw-icon name="layers" size=${sz}></sw-icon>${ltrNum(`${c.covers_open}/${c.covers}`)}</button>${open
      ? html`<span class="cmenu" role="group" data-cover-menu=${a.area_id} aria-label=${label(hs('qCovers'))}>
          <button type="button" class="qb ico" data-cover="open" aria-label=${hs('coversOpen')} title=${hs('coversOpen')} @click=${(e: Event) => this.onQuickAct(e, a, 'covers_open')}><sw-icon name="arrowUp" size=${sz}></sw-icon></button>
          <button type="button" class="qb ico" data-cover="stop" aria-label=${hs('coversStop')} title=${hs('coversStop')} @click=${(e: Event) => this.onQuickAct(e, a, 'covers_stop')}><sw-icon name="stopSquare" size=${sz - 2}></sw-icon></button>
          <button type="button" class="qb ico" data-cover="close" aria-label=${hs('coversClose')} title=${hs('coversClose')} @click=${(e: Event) => this.onQuickAct(e, a, 'covers_close')}><sw-icon name="arrowDown" size=${sz}></sw-icon></button>
        </span>`
      : nothing}`;
  }

  /** The floor card's "turn off" control (owner answer 6): one button with a menu (default) or two direct buttons - lights / all. */
  private renderFloorOff(f: DeviceFloor) {
    if (this.screen.floor_off === 'buttons') {
      const off = this.offline;
      return html`<span class="foff" data-floor-off=${f.floor_id}>
        <button type="button" data-floor-off-kind="lights_off" ?disabled=${off} title=${hs('offFloorLights')} aria-label=${`${hs('offFloorLights')} · ${f.name}`} @click=${() => void this.dialog?.show({ scope: 'floor', id: f.floor_id, name: f.name, kind: 'lights_off' })}><sw-icon name="light" size=${14}></sw-icon>${hs('offLights')}</button>
        <button type="button" class="danger" data-floor-off-kind="all_off" ?disabled=${off} title=${hs('offFloorAll')} aria-label=${`${hs('offFloorAll')} · ${f.name}`} @click=${() => void this.dialog?.show({ scope: 'floor', id: f.floor_id, name: f.name, kind: 'all_off' })}><sw-icon name="bolt" size=${14}></sw-icon>${hs('offAll')}</button>
      </span>`;
    }
    return html`<devices-bulk-menu class=${this.offline ? 'off-dim' : ''} scope="floor" .targetId=${f.floor_id} .targetName=${f.name} .counts=${f.counts} variant="menu" triggerLabel=${tr('כבה קומה')} data-floor-menu=${f.floor_id}></devices-bulk-menu>`;
  }

  /** The rows above the summary (owner: one row per alert, at most three; no paragraphs): the triggered alarms, or "no connection". */
  private renderBanner(t: DeviceTree) {
    if (this.lay.editing) return nothing;
    if (this.offline) {
      return html`<div class="conn" role="status" data-home-offline><sw-icon name="offline" size=${17}></sw-icon><b>${hs('offline')}</b>${this.isPhone ? nothing : html`<span class="w">${hs('valuesFrom', { t: this.lastOkTime() })}</span>`}
        <span class="gx"><span class="spin" aria-hidden="true"></span>${this.isPhone ? nothing : html`<span class="w">${hs('reconnecting')}</span>`}<button type="button" class="abtn" data-home-retry @click=${() => { this.live.refreshAll([]); void this.load(); }}>${hs('retry')}</button></span></div>`;
    }
    const list = homeAlerts(t, this.isPhone ? 2 : 3).filter((x) => !this.acked.includes(`${x.scope}:${x.id}`));
    if (!list.length) return nothing;
    return html`<div class="alerts" role="alert" data-home-alerts=${list.length}>${list.map((x) => {
      const key = `${x.scope}:${x.id}`;
      const where = x.scope === 'building' ? '' : x.name;
      const area = x.scope === 'area' ? areaById(t, x.id) : undefined;
      return html`<div class="al" data-home-alert=${key}><sw-icon name="shield" size=${17}></sw-icon><b>${hs('alarmTriggered')}</b>${where ? html`<span class="w">${bidi(where)}</span>` : nothing}
        <span class="gx">${this.isPhone
          ? nothing
          : area
            ? html`<button type="button" class="abtn" data-alert-open @click=${() => this.openArea(area)}>${hs('openArea')}</button>`
            : canOpen('#/security/alarm')
              ? html`<button type="button" class="abtn" data-alert-security @click=${() => (location.hash = '#/security/alarm')}>${hs('toSecurity')}</button>`
              : nothing}
          <button type="button" class="abtn" data-alert-ack aria-label=${hs('ack')} @click=${() => (this.acked = [...this.acked, key])}>${hs('ack')}</button></span></div>`;
    })}</div>`;
  }

  /** Phone (owner): one floor at a time - the floor switch and the "עץ" button that opens the whole tree in a sheet. */
  private phoneFloorOf(floors: DeviceFloor[]): DeviceFloor | undefined {
    return floors.find((f) => f.floor_id === this.selected) ?? floors[0];
  }

  private renderPhoneFloors(t: DeviceTree) {
    const floors = this.floorsOf(t);
    if (!floors.length) return nothing;
    const cur = this.phoneFloorOf(floors);
    return html`<div class="pfl" data-phone-floors>
      <button type="button" class="treebtn" data-phone-tree aria-haspopup="dialog" @click=${() => (this.treeSheet = true)}><sw-icon name="list" size=${16}></sw-icon>${hs('tree')}</button>
      ${floors.length > 1
        ? html`<span class="segs" role="group" aria-label=${hs('floorsLabel')}><button type="button" data-phone-floor="all" aria-pressed=${String(this.selected === 'all')} @click=${() => (this.selected = 'all')}>${hs('allFloors')}</button>${floors.map((f) => html`<button type="button" data-phone-floor=${f.floor_id} aria-pressed=${String(this.selected !== 'all' && f.floor_id === cur?.floor_id)} @click=${() => this.pick(f.floor_id)}>${bidi(f.name)}</button>`)}</span>`
        : nothing}
    </div>`;
  }

  /** The phone's sheet: the floor tree (an area opens in the quick-control sheet, AREAPOPUP-297). */
  private renderSheets(t: DeviceTree) {
    if (!this.isPhone) return nothing;
    if (this.treeSheet) {
      return html`<div class="scrim" @click=${() => (this.treeSheet = false)}></div>
        <div class="hsheet" role="dialog" aria-modal="true" aria-label=${hs('treeTitle')} data-tree-sheet
          @keydown=${(e: KeyboardEvent) => modalKeydown(e, e.currentTarget as Element, () => ((this.treeSheetByKey = true), (this.treeSheet = false)), this.treeLayer)}
          @click=${(e: Event) => { if ((e.composedPath() as Element[]).some((n) => n instanceof HTMLElement && n.dataset?.treeSelect !== undefined)) this.treeSheet = false; }}>
          <div class="grab" aria-hidden="true"></div>
          <div class="sh"><b>${hs('treeTitle')}</b><button type="button" class="x" aria-label=${hs('close')} @click=${(e: MouseEvent) => ((this.treeSheetByKey = e.detail === 0), (this.treeSheet = false))}><sw-icon name="close" size=${15}></sw-icon></button></div>
          ${this.renderTreePanel(t)}
        </div>`;
    }
    return nothing;
  }

  /** AREAPOPUP-297: the one quick-control element of the screen (closed = out of the way; the same element serves every area). */
  private renderQuickSheet() {
    const q = this.quick;
    // CR-HOME-LAZY-2440: a chunk of its own - rendered from the first press (or once the idle warm-up brought it), and stays from then on
    if (!this.quickUsed && !screenDefined('area-quick-sheet')) return nothing;
    const live = q ? (this.findArea(q.area.area_id)?.area ?? q.area) : null; // the tree's fresh counts while it is open
    const it = q ? this.lay.item(`area:${q.area.area_id}`) : undefined;
    return html`<area-quick-sheet data-area-quick=${q?.area.area_id ?? nothing} .area=${live} .floorName=${q?.floorName ?? ''} .presence=${q && this.presenceMayRead() ? areaPresence(this.presenceSnap, q.area.area_id) : null} .icon=${it?.icon ?? 'home'} .mode=${q?.mode ?? 'drawer'} ?open=${!!q}
      .origin=${q?.origin ?? null} ?canBulk=${this.bulkAllowed} ?offline=${this.offline} @close=${() => (this.quick = null)} @area-bulk=${this.onQuickBulk}></area-quick-sheet>`;
  }

  private renderTile(a: DeviceArea, unassigned = false) {
    const c = a.counts;
    const pills = this.pillsShown(c);
    const on = anythingOn(c) && !this.offline;
    const bulk = !unassigned && this.bulkAllowed && a.can_bulk === true;
    const it = this.lay.item(`area:${a.area_id}`); // CR-007 6b: the layout's own title and icon
    const bubble = this.skin.bubble;
    // HOME-295: the area's quick actions on the bottom line (its own choice, home.screen.area_quick), the room temperature in the head
    // (tile_climate), the alarm colours the tile, and with no connection the last values are grey with their time
    const quick = unassigned ? nothing : this.renderQuick(a, tileQuickMax(window.innerWidth), false);
    const bad = !unassigned && a.counts.alarm === 'triggered';
    const temp = !unassigned && showRoomTemp(a, this.screen.tile_climate) ? html`<span class="tmp" data-area-temp>${ltrNum(`${(a.temperature as number).toFixed(1)}°`)}</span>` : nothing;
    const sub = bad
      ? html`<div class="sub bad" data-area-alert>${hs('alarmTriggered')}</div>`
      : this.offline && !unassigned
        ? html`<div class="sub" data-area-stale>${hs('lastUpdate', { t: this.lastOkTime() })}</div>`
        : quick !== nothing
          ? nothing // the quick row carries the counts (the mockup: name, temperature, the actions - no second line of counts)
          : html`<div class="pills">${this.renderIndicators(a)}</div>`;
    return html`<div class=${classMap({ 'tile-wrap': true, bulk, 'has-qa': quick !== nothing })} data-lay-key=${`area:${a.area_id}`}><a
      class=${classMap({ tile: true, on, empty: c.entities === 0, unassigned })}
      href=${`#/devices/areas/${encodeURIComponent(a.area_id)}`}
      data-area=${a.area_id}
      data-on=${String(on)}
      ?data-bad=${bad}
      data-counts=${pills.map((p) => `${p.key}:${p.on === null ? p.total : `${p.on}/${p.total}`}`).join(' ')}
      style=${bubble && !unassigned ? `--h:var(--sw-hue-${hueOf(a.area_id)})${on ? ';--sw-m-tone:var(--sw-lit);--sw-m-on:1' : ''}` : nothing}
      aria-label=${tr('{name} · {entities} התקנים', { name: a.name, entities: c.entities })}
      @click=${(e: MouseEvent) => this.onAreaLink(e, a.area_id)}
    >
      <div class="tile-head">
        ${bubble ? html`<span class="ring"><sw-icon .name=${it?.icon ?? (unassigned ? 'help' : 'home')} size=${18}></sw-icon></span>` : nothing}
        <sw-icon .name=${bad ? 'warning' : it?.icon ?? (unassigned ? 'help' : 'home')} size=${16}></sw-icon>
        <span class="name">${bidi(titleOf(it, a.name))}</span>
        ${temp}
        ${on ? html`<span class="dot" title=${tr('יש התקן פעיל')}></span>` : nothing}
      </div>
      ${sub}
    </a>${quick}${bulk
      ? html`<devices-bulk-menu scope="area" .targetId=${a.area_id} .targetName=${a.name} .counts=${c} variant="popover" label=${tr('פעולות לאזור')} data-bulk-area=${a.area_id}></devices-bulk-menu>`
      : nothing}</div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'devices-building': DevicesBuilding;
  }
}
