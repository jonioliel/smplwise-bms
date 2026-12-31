import { LitElement, html, css, nothing } from 'lit';
import { leadReserveStyles } from '../styles/lead-reserve';
import { customElement, property, state, query } from 'lit/decorators.js';
import '../components/sw-button';
import '../components/sw-badge';
import '../components/sw-chip';
import '../components/sw-drawer';
import '../components/sw-popover';
import '../components/sw-icon';
import '../components/sw-field';
import '../components/sw-camera-tile';
import '../components/sw-state-panel';
import '../components/sw-dialog';
import '../components/sw-page';
import '../map/sw-plan-canvas';
import { polygonCentroid, type PlanMarker, type MarkerSelectDetail, type PlanView, type SwPlanCanvas } from '../map/sw-plan-canvas';
import { ADJACENT_LABEL, parsePicks, serializePicks, suggestAdjacent, type AdjacentSuggestion } from '../map/adjacent-cameras';
import type { StateKind } from '../components/sw-badge';
import type { SceneKind } from '../components/sw-scene';
import { demoCameras, demoEntities, demoFloors, demoRooms, type DemoCamera, type DemoEntity } from '../fixtures/demo';
import { demoScene } from '../fixtures/catalog';
import { t } from '../i18n/he';
import { navigate, replaceRoute } from '../router';
import { registerScreenEdit } from '../shell/screen-edit';
import { PhoneWidth, phoneRestricted } from '../shell/phone';
import { timeText } from '../api/day-format';
import { cameraState, entityName, loadMap, updateAnchor, type MapBundle } from '../api/maps';
import { snapshotUrl, type Transport } from '../api/media';
import { entryFloor, findFloor, loadTree, type CatalogTree } from '../api/catalog';
import { can, canAnywhere, cap, isApi, nvrLess, session } from '../api/session';
import { listCameras } from '../api/maps';
import { STANDALONE_LABEL, STANDALONE_OFFLINE_TILE, isStandaloneRow, mapCameraAnchors, mapCameraLayerShown, standaloneMapNote } from '../api/camera-visibility';
import { dimmedActionTitle, mapCardGrantNote } from './lock-reason';
import { getBuildingPresence, type BuildingSnapshot } from '../api/building-presence';
import { POLL_MS as PRESENCE_POLL_MS, zoneChip, zoneTone } from '../api/building-presence-logic';
import { bidi } from '../i18n/bidi';
import { ApiError, describeError } from '../api/client';
import type { Anchor } from '../api/types';
import { pointInPolygon } from '../api/zones';
import { createView, listViews, wallHref, type SavedView } from '../api/views';
import { toggled } from '../components/sw-toggle';
import { ACTION_ERROR_LABEL, ACTION_STATUS_LABEL, awaitAction, domainLabel, entityMarkerKind, entityTone, fmtTime, runAction, stateLabel, subscribeHa, type HaActionArgSpec, type HaActionRecord, type HaActionSpec, type HaEntity } from '../api/ha';
import { geometryFor } from '../api/geometry';
import { circuitToken, type AnchorPosition, type CatalogLookup, type GeometryDoc } from '../map/geometry';
import { stateEntitiesOf } from '../map/state-facts';
import { LiveLine, OneReading, samePlan, withCameraStatus, withHeard, withLiveState, type Heard } from './floor-map-live';
import { FLOOR_LAYER_IDS, LATE_FLOOR_LAYERS, LoadGeneration, RefMemo, restoredLayers, stateFactsMemo, type FloorLayer, type StateFactsMemo } from './floor-map-state';
import { DEFAULT_PRESENCE_FADE_MIN, isLightEntity, isOpeningEntity, isPresenceEntity, layerSignature, parsePresenceFade, presenceStepMs, roomStates, type PresenceFade, type RoomStateLayer } from '../map/room-state';
import { loadLibrary } from '../api/plan-catalog';
import { default3dDue, defaultViewIs3d, fallbackLevelId, hoverLabelsOf, isTypingTarget, libraryLookups, loadPlan3d, readPlanImage, sceneZonesOf, stateLampsOf, stateRoomsOf, writePlanImage } from '../map/floor-view-shared';
import type { CatalogMaterialLookup } from '../map/material-resolve';
import { buildScene, entityMeta, type Catalog3DLookup, type SceneAnchor, type SceneDescription, type SceneInput } from '../map/scene-builder';
import { sameScene } from '../map/scene-equal';
import type { ScenePreset } from '../map/scene-three'; // type only: the three chunk stays out of the entry bundle
import { modeFromWire, type QualityMode } from '../map/quality-mode';
import type { FloorRequestDetail, HudCornerDetail, LevelSelectDetail, PartSelectDetail, RealisticChangeDetail, WalkChangeDetail } from '../map/sw-plan-3d';
import { BAKE_BUTTON_HE, BAKE_TITLE_HE, autoBakeWanted, bakeStatus, hasStills, renderStills, runFloorBake, stillsLevel } from './floor-stills';
import { isWallDisplay, viewMode } from '../map/quality-ladder';
import { NO_PINS, applyWallParams, resolveWallPlan, type WallPins } from '../map/wall-plan-mode';
import { planChangeKey } from '../map/plan-change-key';
import { STILL_RECIPE_Q2 } from '../map/still-bake';
import { DEFAULT_VIEW, planViewPrefs, type PlanViewDials } from '../api/plan-view';
import { resolveSite, type ResolvedSite } from '../map/sun';
import { boundItemOf } from '../map/part-select';
import { groupDescription, pillPrefsOf, summarizeRooms, type PillAnchor, type RoomPill, type RoomSummary } from '../map/room-pills';
import { DEFAULT_STACK_MODE, STACK_KEY, levelTags, spreadDescription, stackPrefsOf, stackTap, type LevelTag, type StackMode } from '../map/stack-layout';
import type { RoomOpenDetail, StackLevelDetail } from '../map/room-pill-view';
import '../components/sw-room-card';
import type { RoomCardActionDetail, RoomCardBulkDetail, RoomCardClimate, RoomCardLight, RoomCardModel, RoomCardOpening, RoomCardPlace } from '../components/sw-room-card';
import { sharedChip, zonesWithChips } from '../map/shared-space';
import '../components/sw-share-members';
import { WEBGL_UNAVAILABLE_HE, webglAvailable } from '../map/webgl';
import { anchorOnLevel, initialLevel } from '../map/studio-ops';
import { effectiveTransport, productSettings } from '../api/prefs';
import { demoSceneInput, demoSceneLabels } from '../fixtures/demo-3d';
import { circuitAction } from '../map/circuit-action';
import { HUD_BELOW_LIST, HUD_EDGE, HUD_GAP, HUD_MINIMAP, HUD_MINIMAP_PHONE, HUD_PHONE_MAX, HUD_PILL_ROW, HUD_WALK_SHEET, endItemWidth, hudBottom, hudEnd, listBottom, needsSecondRow, type HudCorner } from '../map/hud-layout';
import { countLabel, renderLevelChips } from './plan-studio-panel';
import { CONTROL_STATES, controlDescription, controlSceneInput } from '../map/skin-control';
import { getFloorSkins, uploadControlImage } from '../api/skins';
// CR-038 slice 3: the device card's "{tickets}" entry and the open-count chip (section 12.1; nothing while the module is off)
import '../tickets/ticket-count-chip';
import { openDeviceTickets } from '../tickets/ticket-count-chip';
import { deviceTicketsOn } from '../tickets/device-entry';
import { dt } from '../tickets/device-text';
// TKMAP1: "open a service request" from a camera / device on the live map (the element is attached to the new request)
import '../tickets/map-create';
import { mapCreateLabel, mapTicketsOn } from '../tickets/map-create';
import type { MapElementDraft } from '../api/tickets-map';
import { incidentsModuleOn } from '../shell/nav'; // CR-LIVEEVENT100 (T4): the map's "open here" only while the module is on
import { mayOpenHere, openIncident } from '../api/incidents';
import { it as incText } from '../i18n/incidents';
import { dwt } from '../i18n/door-windows';
import { tr } from '../i18n/msg/plan-editor';
import { argKey, argsToSend } from './map-action-args';
import { bulkBusyKind, bulkItemFailed, bulkResultOf, bulkThrownOutcome } from './map-room-bulk';
import { answerLost, physicalOutcome } from '../api/physical-outcome';
import { TapOnce } from '../components/tap-once';
import { doorFailure, doorOfRecord, type DoorResult } from '../api/door-result'; // DOOR-RESULT-2630
import { PLAYBACK, canOpen } from '../shell/can-open';

/** Hebrew names for enum choices the adapters offer (T040). */
const ARG_CHOICE_HE: Record<string, string> = { off: tr('כבוי'), heat: tr('חימום'), cool: tr('קירור'), heat_cool: tr('חימום/קירור'), auto: tr('אוטומטי'), dry: tr('ייבוש'), fan_only: tr('מאוורר בלבד') };

type ScreenState = 'ready' | 'loading' | 'empty' | 'error' | 'forbidden' | 'stale' | 'partial';
type Layer = FloorLayer; // the ids, the late layers and the stored-list rule live in floor-map-state.ts

const LAYERS: { id: Layer; icon: 'camera' | 'door' | 'light' | 'sensor' | 'map' | 'wall' | 'grid' | 'stairs' | 'activity' | 'image'; label: () => string }[] = [
  { id: 'cameras', icon: 'camera', label: () => t('floor.cameras') },
  { id: 'doors', icon: 'door', label: () => t('floor.doors') },
  { id: 'lights', icon: 'light', label: () => t('floor.lights') },
  { id: 'sensors', icon: 'sensor', label: () => t('floor.sensors') },
  { id: 'zones', icon: 'map', label: () => tr('חדרים ואזורים') },
  { id: 'structure', icon: 'wall', label: () => tr('מבנה') },
  { id: 'objects', icon: 'grid', label: () => tr('עצמים') },
  { id: 'connectors', icon: 'stairs', label: () => tr('מחברים') },
  { id: 'states', icon: 'activity', label: () => tr('מצבי חדרים') },
  { id: 'photo', icon: 'image', label: () => tr('תמונת הקומה') },
];
/** Layers that came after the first stored layer lists: stored as "-<id>" when switched off, so an old list still shows them. */
const LATE_LAYERS = LATE_FLOOR_LAYERS;
/** SCOPE-LISTS-2820: one of these leads from the card of an alarm row to the alarm page; alarm.view alone shows the state. */
const ALARM_OPERATE = ['alarm.arm', 'alarm.disarm', 'alarm.bypass'];

/** One build of the 3D scene with what it was built from (T087): the structure keys compare by identity, the live states
 * by a signature string; the camera list and hover labels are built with it. */
interface SceneBuild {
  structure: unknown[];
  /** The structure keys without the level filter: the all-levels scene of the strip is keyed on these alone (CR-006
   * 1a review nit: a level switch must not redraw the thumbnails). */
  structureAll: unknown[];
  states: string;
  desc: SceneDescription;
  /** Every level of the floor for the thumbnail strip (CR-006): `desc` itself while no level filter is on. */
  all: SceneDescription;
  cameras: { id: string; label: string }[];
  labels: Record<string, string>;
}

const SCENES: SceneKind[] = ['entrance', 'lobby', 'corridor', 'hall', 'parking', 'warehouse', 'backyard', 'driveway', 'night'];

/**
 * SC04 — interactive floor plan (board 1 screen 4). Backed by the add-on API (published plan image,
 * anchors, camera registry) with the demo fixtures as a stand-in when no backend answers.
 */

/** A short label for a floor button: the number in the name ("קומה -1" → "-1", "מתנס – קרקע" → "קרקע", else first 4 letters). */
/** PLAN3D-R28-UI-2433: a cover that is a door (the room card draws a door, not a shutter). */
const DOOR_COVERS: ReadonlySet<string> = new Set(['door', 'garage', 'garage_door', 'gate']);
/** PLAN3D-R28-UI-2433: this browser's spread / building choice for "every level" (map/stack-layout.ts STACK_KEY). */
function readStackMode(): StackMode {
  try {
    const v = localStorage.getItem(STACK_KEY);
    return v === 'closed' || v === 'open' ? v : DEFAULT_STACK_MODE;
  } catch {
    return DEFAULT_STACK_MODE;
  }
}

function floorShort(name: string): string {
  const num = name.match(/-?\d+/);
  if (num) return num[0];
  if (/קרקע/.test(name)) return tr('ק');
  if (/גג/.test(name)) return tr('גג');
  if (/מרתף/.test(name)) return tr('מ');
  const last = name.split(/[\s–-]+/).filter(Boolean).pop() ?? name;
  return last.slice(0, 4);
}

@customElement('explore-floor-map')
export class ExploreFloorMap extends LitElement {
  /** The phone options (ui.mobile): re-render when the width crosses 768 px or an option changes. */
  private readonly phone = new PhoneWidth(this);
  @property() floorId = 'f0';
  @property() screenState: ScreenState = 'ready';
  /** Search hits: zone id to highlight and zoom to; camera / entity id whose pin to open. */
  @property() focusZone = '';
  @property() focusCamera = '';
  @property() focusEntity = '';
  /** A global search hit of kind object (T085): the object to centre on and mark. */
  @property() focusObject = '';
  /** M043: `picks=` - the anchor ids of a multi-camera selection to restore (Back from the wall or playback the
   * selection opened; the map writes it into the address while picking). */
  @property() picksParam = '';
  /** K88: hosted inside another screen (the devices building view, an area card): no crumbs / title / floor select, and a
   * room tap reports the linked area (`area-open`) instead of opening the room card. */
  @property({ type: Boolean, reflect: true }) embedded = false;
  /** K88: the small area-card form - the 2D/3D toggle only, no layer tools. */
  @property({ type: Boolean, reflect: true }) compact = false;
  /** K88: the other floors' bundles for the 3D floor strip (state dots), loaded once the 3D view opens. */
  @state() private otherBundles: Record<string, MapBundle | null> = {};
  /** K88 phone bottom sheet: the side list's tall form. */
  @state() private sheetTall = false;
  @state() private focusedObjectId: string | null = null;
  @state() private selectedZoneId: string | null = null;

  @state() private bundle: MapBundle | null = null;
  /** NVRLESS-CAMERAS-2411: without an NVR, the ids of the cameras without a recorder (their anchors stay on the camera layer). */
  private standaloneIds: Set<string> = new Set();
  @state() private tree: CatalogTree | null = null;
  @state() private loadError = '';
  @state() private noFloors = false;
  @state() private selectedId: string | null = null;
  /** TKMAP1: the element a new service request is being opened for (the create form over the map) */
  @state() private ticketFor: MapElementDraft | null = null;
  @state() private anchor: { x: number; y: number } | null = null;
  @state() private layers = new Set<Layer>(FLOOR_LAYER_IDS);
  /** The loaded plan picture under the structure (owner request 2026-09-26). Not an anchor layer: a switch of its own,
   * remembered per floor in this browser like the layers. */
  @state() private planImage = true;
  /** T085: the library's shapes for the object layer, fetched by the bundle's catalog revision. */
  @state() private catalogLookup: CatalogLookup | null = null;
  @state() private levelFilter: string | null = null;
  /** PLAN3D-R28-UI-2433: the product settings the round 28 3D map reads (room pills, room card, spread levels); null = the defaults. */
  @state() private r28: Record<string, unknown> | null = null;
  /** "every level" as built (`closed`) or spread apart (`open`), this browser's last choice; the spread level in focus (first tap). */
  @state() private stackMode: StackMode = readStackMode();
  @state() private stackFocus: string | null = null;
  /** "כבה הכול" / closing a shutter waiting for its confirmation (`map.room_card_confirm` = bulk). */
  @state() private roomConfirm: RoomCardBulkDetail | null = null;
  private r28Memo: { key: unknown[]; out: { desc: SceneDescription; pills: RoomPill[]; anchors: RoomPill[]; tags: LevelTag[]; spread: boolean } } | null = null;
  private roomsMemo: { bundle: MapBundle; layer: RoomStateLayer | null; layers: Set<Layer>; rooms: RoomSummary[] } | null = null;
  /** Plan Studio: the published structure of the shown version (fetched by hash after the bundle). */
  @state() private geometry: GeometryDoc | null = null;
  /** T087: the 2D / 3D toggle. The element's module - and with it the three chunk - is imported on the first switch. */
  @state() private view3d = false;
  /** map.default_view = 3d: switch to the 3D once the floor's scene is available (once per floor load). */
  private default3d = false;
  @state() private threeState: 'idle' | 'loading' | 'ready' | 'error' = 'idle';
  @state() private threeError = '';
  @state() private preset3d: ScenePreset = 'iso';
  /** CR-029 S4: the eye-level walk asked for the walk world (the element's `walk-change`); the scene is then built with it. */
  @state() private walk3d = false;
  /** CR-029 S1: the 3D draws the realistic level - the description carries its realistic part (realistic-change). */
  @state() private real3d = false;
  /** What the 3D element keeps in the stage's top-end corner (its `hud-corner` event): the time pill, the walk's minimap, or nothing. The circuit
   * buttons and the level bar's second row stand below it (map/hud-layout.ts). */
  @state() private corner3d: HudCorner = null;
  private materials3d: CatalogMaterialLookup | null = null;
  /** The installation's 3D quality default (plan.quality), handed to the element so it builds once at the right level. */
  @state() private quality3d: QualityMode | null = null;
  @state() private catalog3d: Catalog3DLookup | null = null;
  private itemNames = new Map<string, string>();
  private sceneMemo: SceneBuild | null = null;
  private sceneTimer = 0;
  private sceneDue = false;
  private geomSeq = 0;
  /** CR-006 1b: the installation's presence fade (plan.presence_fade) and the instant the state layer is derived for;
   * while a tint is fading the instant steps at the fade's cadence (presenceStepMs), so the layer - and the scene built
   * from it - changes only at those steps and the same instant gives the same layer. */
  @state() private presenceFade: PresenceFade = DEFAULT_PRESENCE_FADE_MIN;
  /** The live transport of the camera card's player (the installation's, or this browser's override); null until the
   * settings are read - the card shows its snapshot meanwhile, so a WebRTC-only choice never starts on another transport. */
  @state() private liveTransport: Transport | null = null;
  @state() private stateNow = Date.now();
  private fadeTimer = 0;
  /** What the state layer reads from the structure (the openings' gap midpoints, the lamp objects), per document. */
  private stateFacts: StateFactsMemo | null = null;
  private roomStateMemo: { bundle: MapBundle; geometry: GeometryDoc | null; catalog: CatalogLookup | null; layers: Set<Layer>; now: number; fade: PresenceFade; stale: boolean; layer: RoomStateLayer | null } | null = null;
  /** 06:RACE-1: the shell re-uses this element when only the floor in the address changes; only the latest load writes the screen. */
  private loads = new LoadGeneration();
  /** 06:PERF-6: values the render reads several times, kept while what they are computed from is the same object. */
  private refMemos = new Map<string, RefMemo<unknown>>();
  private memo<T>(name: string, refs: readonly unknown[], make: () => T): T {
    let m = this.refMemos.get(name);
    if (!m) this.refMemos.set(name, (m = new RefMemo<unknown>()));
    return m.get(refs, make) as T;
  }
  @state() private pinned = false;
  @state() private panel = false;
  /** Multi-camera selection (T043): anchor ids of the picked cameras while the mode is on. */
  @state() private multi = false;
  /** Side list of what is on the plan (2.10): open state kept per browser. */
  @state() private sideList = (() => { try { return localStorage.getItem('sw.map.sidelist') === '1'; } catch { return false; } })();
  /** Owner round 3 (2.6): a jump from the list pans only, unless the viewer asks for a zoom as well. */
  @state() private jumpZoom = (() => { try { return localStorage.getItem('sw.map.jumpzoom') === '1'; } catch { return false; } })();
  private focusZoom = true;
  private focusZoomTimer = 0;
  /** "Save the selection as a view" dialog (T043) and the view it produced. */
  @state() private saveView: { name: string; cols: number; rows: number; shared: boolean; canShare: boolean; busy: boolean; error: string | null } | null = null;
  @state() private savedView: SavedView | null = null;
  @state() private picked: string[] = [];
  @state() private narrow = false;
  @state() private syncConnected = true;
  /** MAP-LIVE-STATE-2820: the live connection is lost (screens/floor-map-live.ts LiveLine): since when, and no camera is drawn as live. */
  @state() private liveLostAt: Date | null = null;
  /** A plan was published while this map is open: `ready` waits for the viewer, `loading` / `failed` follow his press. */
  @state() private newPlan: '' | 'ready' | 'loading' | 'failed' = '';
  private liveLine = new LiveLine((down) => (this.liveLostAt = down ? this.lastHeardAt : null));
  private lastHeardAt = new Date();
  /** A re-read that failed: the next heartbeat asks again. */
  private rereadDue = false;
  /** What was told while a reading of the floor is on its way: newer than its answer. One for each reading. */
  private hearing = new Set<Heard>();
  private reads = new OneReading();
  /** DOOR-RESULT-2630: `door` - a door opening's result (api/door-result.ts), shown on the entity card and the room card instead of the
   * generic action status (a WisKey door's row is "confirmed" by the door path, which is not "the state updated"). */
  @state() private action: { entityId: string; spec: HaActionSpec; record: HaActionRecord | null; error: string; busy: boolean; door?: DoorResult } | null = null;
  @state() private confirmSpec: { entityId: string; spec: HaActionSpec } | null = null;
  private stopWs: (() => void) | null = null;
  @query('sw-plan-canvas') private canvas?: SwPlanCanvas;
  @query('.stage') private stage?: HTMLDivElement;

  private mq = window.matchMedia('(max-width: 767px)');
  private onMq = () => (this.narrow = this.mq.matches);

  static styles = css`
    ${leadReserveStyles}
    :host {
      display: flex;
      flex-direction: column;
      block-size: 100%;
      min-block-size: 0;
    }
    /* AUDIT30-I4: the sw-page frame fills the screen; the counts line sits under the title row with the old inset */
    sw-page.fpage {
      flex: 1;
      min-block-size: 0;
    }
    .fsub {
      padding: 0 16px 8px;
      margin: 0;
    }
    .head {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      gap: 10px 12px;
      padding: 14px 24px 12px;
    }
    /* the header dropdown's lead reserve (styles/lead-reserve.ts) is ADDED to the row's own start padding, never in its place
       (the plain snippet's padding-inline-start outranked .head and dropped the 24 / 12 px inset: classic map pixel baselines) */
    .head.lead-head {
      padding-inline-start: calc(24px + var(--sw-lead-reserve, 0px));
    }
    .crumbs {
      display: flex;
      align-items: center;
      gap: 4px;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
      margin-block-end: 4px;
    }
    .crumbs a {
      color: inherit;
      text-decoration: none;
    }
    .crumbs sw-icon {
      color: var(--sw-border-strong);
    }
    .sub {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-sm);
      margin-block-start: 2px;
      display: flex;
      gap: 8px;
      align-items: center;
      flex-wrap: wrap;
    }
    .spacer {
      flex: 1;
    }
    .tools {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .tools sw-field {
      inline-size: 170px;
    }
    .layers {
      display: inline-flex;
      gap: 2px;
      background: var(--sw-surface-3);
      border-radius: var(--sw-r-sm);
      padding: 2px;
    }
    .layers button {
      border: 0;
      background: transparent;
      inline-size: 28px;
      block-size: 26px;
      border-radius: var(--sw-r-xs);
      display: grid;
      place-items: center;
      color: var(--sw-text-3);
      cursor: pointer;
    }
    .layers button.on {
      background: var(--sw-surface);
      color: var(--sw-accent-text);
      box-shadow: var(--sw-shadow-1);
    }
    .stage {
      position: relative;
      flex: 1;
      min-block-size: 360px;
      margin: 0 24px 24px;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-lg);
      background: var(--sw-surface);
      box-shadow: var(--sw-shadow-1);
      overflow: hidden;
    }
    .floorbtns {
      position: absolute;
      inset-inline-start: 12px;
      inset-block-start: 56px;
      z-index: var(--sw-z-map-ui);
      display: flex;
      flex-direction: column;
      gap: 4px;
      max-block-size: 60%;
      overflow: auto;
    }
    /* HUD panels over the plan are opaque (owner 2026-10-13, tokens: styles/menu-surface.ts): the quick floor buttons, the floor chip, the
       level bar, the circuit buttons, the selection bar, the side list, the legend and the floor strip paint the menu surface and the strong
       hairline (Bubble's menu hairline is its own surface: no edge on the plan's ground), with no blur - a see-through panel overlaps its own
       text with the drawing behind it */
    .floorbtns button {
      font: inherit;
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-semibold);
      min-inline-size: 38px;
      padding: 6px 8px;
      border-radius: var(--sw-r-sm);
      border: 1px solid var(--sw-border-strong);
      background: var(--sw-menu-surface);
      color: var(--sw-text-2);
      cursor: pointer;
      box-shadow: var(--sw-shadow-1);
      direction: ltr;
    }
    .floorbtns button.on {
      background: var(--sw-accent);
      border-color: var(--sw-accent);
      color: var(--sw-text-inverse); /* the ink of an accent fill: white on the light schemes' blue, dark on the dark schemes' light blue (--sw-on-video was white on both: 2:1 on a dark Domus / Crystal) */
    }
    .jz {
      display: flex;
      gap: 6px;
      align-items: center;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
      padding: 6px 12px;
      border-block-end: 1px solid var(--sw-border);
    }
    /* entity card on phones (owner round 3, 3.6): full-width actions, stacked state row */
    @media (max-width: 640px) {
      .estate {
        flex-direction: column;
        align-items: flex-start;
        gap: 4px;
      }
      .eactions {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .eactions .actrow {
        display: flex;
        flex-direction: column;
        align-items: stretch;
      }
      .eactions .actrow sw-button {
        min-inline-size: 0;
      }
      /* the map keeps the screen: one scrolling row of tools, floor buttons replace the floor select, no editor entry */
      .tools {
        flex-wrap: nowrap;
        overflow-x: auto;
        max-inline-size: 100%;
        padding-block-end: 2px;
      }
      .tools .layers,
      .tools sw-field,
      .tools sw-button[icon='edit'] {
        display: none;
      }
      /* the 3D toggle stays in the scrolling tool row, never squeezed (ruling R-P4-7) */
      .tools sw-button[data-view-3d] {
        flex: none;
      }
      .tools .note {
        white-space: nowrap;
      }
      .rename {
        flex-wrap: wrap;
      }
    }
    .floorchip {
      position: absolute;
      inset-inline-start: 12px;
      inset-block-start: 12px;
      z-index: var(--sw-z-map-ui);
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: var(--sw-menu-surface);
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-md);
      padding: 6px 10px;
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      box-shadow: var(--sw-shadow-1);
    }
    .floorchip sw-icon {
      color: var(--sw-text-2);
    }
    /* The HUD layout contract (map/hud-layout.ts; owner 2026-10-13, the pictures of the opaque panels). The stage carries what the contract needs:
         --hud-end         the inline-end inset of the free band (the edge inset, or past a docked side list / layers list); the corner's blocks
                           here and in the 3D element and the 2D canvas start there
         --hud-circuits-top  where the circuit buttons start: the edge inset, under the 3D time pill's row, or under the walk's minimap
         --hud-bar-top / --hud-cols-top  the level bar's row when it has a row of its own (data-hud-row2), and where the columns start under it
         --hud-bar-h       the bar's measured height (one line, or two when it wraps in its own row)
         --hud-list-bottom how far above the bottom the docked side list stops (the 2D view: above the measured zoom buttons)
         data-corner       what the 3D element keeps in the corner (its hud-corner event)
         data-hud-row2     the level bar does not fit beside the floor chip and the corner's item (needsSecondRow)
       They are written by syncHud(); without them (the first paint, the demo, a test that never mounts the stage) every var() falls back to the old edge. */
    .stage {
      --hud-circuits-top: ${HUD_EDGE}px;
      --hud-bar-top: ${HUD_PILL_ROW}px;
      --hud-cols-top: calc(var(--hud-bar-top) + var(--hud-bar-h, 38px) + ${HUD_GAP}px);
      /* the 3D element's slow-device notice stands under the bar (a skin's chips make the bar taller: Bubble's is 54 px) */
      --hud-hint-top: calc(${HUD_EDGE}px + var(--hud-bar-h, 38px) + ${HUD_GAP}px);
    }
    .stage[data-corner='pill'] {
      --hud-circuits-top: ${HUD_PILL_ROW}px;
    }
    .stage[data-corner='minimap'] {
      --hud-circuits-top: ${HUD_EDGE + HUD_MINIMAP + HUD_GAP}px;
      --hud-bar-top: ${HUD_EDGE + HUD_MINIMAP + HUD_GAP}px;
    }
    @media (max-width: ${HUD_PHONE_MAX}px) {
      .stage[data-corner='minimap'] {
        --hud-circuits-top: ${HUD_EDGE + HUD_MINIMAP_PHONE + HUD_GAP}px;
        --hud-bar-top: ${HUD_EDGE + HUD_MINIMAP_PHONE + HUD_GAP}px;
      }
    }
    /* The level bar is centred in the free band: two logical insets (the start edge, and --hud-end) with auto margins and a fit-content size, so it
       is centred in RTL and LTR alike. The old inset-inline-start: 50% + translateX(-50%) shifted it LEFT by half its own width in RTL, off the
       canvas at 390 px and over the corner's blocks everywhere (the owner's pictures). One line; when the band is too narrow for it beside the floor
       chip and the corner's item it takes a row of its own under them (data-hud-row2) and, if it is still wider than the band, wraps to a second line. */
    .levelbar {
      position: absolute;
      inset-block-start: ${HUD_EDGE}px;
      inset-inline: ${HUD_EDGE}px var(--hud-end, ${HUD_EDGE}px);
      margin-inline: auto;
      inline-size: fit-content;
      max-inline-size: calc(100% - ${HUD_EDGE}px - var(--hud-end, ${HUD_EDGE}px));
      box-sizing: border-box;
      z-index: var(--sw-z-map-ui);
      background: var(--sw-menu-surface);
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-pill);
      padding: 4px 8px;
      box-shadow: var(--sw-shadow-1);
      display: flex;
      white-space: nowrap;
    }
    /* PLAN3D-R28-UI-2433: the building / spread switch of "every level", inside the level bar after a hairline */
    .stackswitch {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      margin-inline-start: 8px;
      padding-inline-start: 8px;
      border-inline-start: 1px solid var(--sw-border-strong);
    }
    .stage[data-hud-row2] .levelbar {
      inset-block-start: var(--hud-bar-top);
      white-space: normal; /* wider than its band (a docked list, many levels): a second line, never a scrolling bar - every chip stays in view */
      text-align: center;
    }
    .circuits {
      position: absolute;
      inset-inline-end: var(--hud-end, ${HUD_EDGE}px);
      inset-block-start: var(--hud-circuits-top, ${HUD_EDGE}px);
      display: flex;
      flex-direction: column;
      gap: 4px;
      z-index: var(--sw-z-map-ui);
      max-inline-size: 260px;
    }
    /* the level bar's own row: the circuit buttons and the floor buttons of both columns start under it */
    .stage[data-hud-row2] {
      --hud-hint-top: var(--hud-cols-top);
    }
    .stage[data-hud-row2] .circuits {
      inset-block-start: max(var(--hud-circuits-top), var(--hud-cols-top));
    }
    .stage[data-hud-row2] .floorbtns,
    .stage[data-hud-row2] .floorstrip {
      inset-block-start: var(--hud-cols-top);
    }
    .circuits .circuit {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      grid-template-areas: "dot name" "dot cnt";
      gap: 0 8px;
      align-items: center;
      text-align: start;
      padding: 6px 10px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-md);
      background: var(--sw-menu-surface);
      box-shadow: var(--sw-shadow-1);
      font: inherit;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text);
      cursor: pointer;
    }
    .circuits .circuit i {
      grid-area: dot;
      inline-size: 12px;
      block-size: 12px;
      border-radius: 50%;
      border: 2px solid var(--kc);
      background: transparent;
    }
    .circuits .circuit.on i {
      background: var(--sw-map-glow);
      box-shadow: 0 0 6px var(--sw-map-glow);
    }
    .circuits .circuit .cnt {
      grid-area: cnt;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
    }
    .circuits .circuit.muted i {
      border-color: var(--sw-stale);
      background: transparent;
      box-shadow: none;
    }
    .circuits .circuit .cnote {
      color: var(--sw-stale-text);
    }
    /* a button that cannot be pressed now is dimmed by its ink and its dot, not by opacity on the box: a faded box would show the plan through it */
    .circuits .circuit:disabled {
      cursor: not-allowed;
      color: var(--sw-text-2);
    }
    .circuits .circuit:disabled i {
      opacity: 0.6;
    }
    .circuits .cstatus {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
      background: var(--sw-menu-surface);
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      padding: 3px 7px; /* 4 / 8 minus the hairline: the box keeps its size */
    }
    .circuits .err {
      color: var(--sw-danger-text);
    }
    @media (max-width: 640px) {
      .circuits.shifted {
        display: none;
      }
    }
    .panel {
      position: absolute;
      inset-inline-end: 12px;
      inset-block-start: 12px;
      z-index: var(--sw-z-map-ui);
      inline-size: 272px;
      max-inline-size: calc(100% - 24px);
      /* the layers list opens over the plan like a popover: opaque, never see-through (owner 2026-10-13) */
      background: var(--sw-menu-surface);
      border: 1px solid var(--sw-menu-border);
      border-radius: var(--sw-r-md);
      box-shadow: var(--sw-shadow-3);
      padding: 12px 14px;
      /* owner bug 2026-09-30: on a phone the stage is shorter than the list and clips it (.stage is overflow: hidden), so
         the toggles at the bottom were unreachable. The panel is capped to the stage and scrolls itself; the swipe
         stays inside it (no chaining to the page or the map behind). */
      max-block-size: calc(100% - 50px); /* the 12 px gap above and below, plus this box's own padding and border (content-box) */
      overflow-y: auto;
      overscroll-behavior: contain;
      touch-action: pan-y;
      -webkit-overflow-scrolling: touch;
    }
    .panel h3 {
      margin: 0;
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-semibold);
    }
    .panel .sub {
      margin-block-end: 6px;
    }
    .panel .prow {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 8px 0;
      border-block-end: 1px solid var(--sw-border);
    }
    .panel .prow:last-of-type {
      border-block-end: 0;
    }
    .panel .prow .lbl {
      display: flex;
      flex-direction: column;
      gap: 1px;
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-medium);
    }
    .panel .prow .cnt {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
      font-weight: var(--sw-fw-regular);
    }
    .panel .pnote {
      margin-block-start: 8px;
      padding: 8px 10px;
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-3);
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
      display: flex;
      gap: 6px;
      align-items: center;
    }
    .panel .pexport {
      margin-block-start: 8px;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 4px;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
    }
    .pickbar {
      position: absolute;
      inset-inline: 12px;
      inset-block-start: 56px;
      z-index: var(--sw-z-map-ui);
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      background: var(--sw-menu-surface);
      border: 1px solid var(--sw-accent);
      border-radius: var(--sw-r-md);
      padding: 8px 10px;
      box-shadow: var(--sw-shadow-2);
      font-size: var(--sw-fs-sm);
    }
    .pickbar .hint {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
    }
    .pickbar .grow {
      flex: 1;
    }
    .pickbar .roomchips {
      display: inline-flex;
      flex-wrap: wrap;
      gap: 6px;
      align-items: center;
    }
    /* M043: the suggested adjacent cameras - its own row under the picks, dashed to read as "offered", not picked */
    .pickbar .suggest {
      flex-basis: 100%;
      display: inline-flex;
      flex-wrap: wrap;
      gap: 6px;
      align-items: center;
      padding-block-start: 6px;
      border-block-start: 1px dashed var(--sw-border);
    }
    .pickbar .suggest .lbl {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-semibold);
    }
    .pickbar .suggest sw-chip small {
      margin-inline-start: 4px;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-regular);
    }
    .shared-members {
      position: absolute;
      inset-inline-start: 12px;
      inset-block-end: 56px;
      z-index: var(--sw-z-map-ui);
      inline-size: 300px;
      max-inline-size: calc(100% - 24px);
      max-block-size: 60%;
      overflow: auto;
      /* the shared room's members card hangs over the plan like the room card: opaque, never see-through (owner 2026-10-13) */
      background: var(--sw-menu-surface);
      border: 1px solid var(--sw-menu-border);
      border-radius: var(--sw-r-md);
      box-shadow: var(--sw-shadow-3);
      padding: 10px 12px;
    }
    .shared-members .sm-head {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      margin-block-end: 6px;
      font-size: var(--sw-fs-sm);
    }
    .shared-members .sm-head span {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
    }
    /* A docked list: it takes the end edge's column from the top to the row of the zoom buttons (--hud-list-bottom: the floor map measures their dock,
       a skin's controls make it 90 px (Classic) or 144 px (Bubble) high; the 3D view has none: HUD_BELOW_LIST). It used to stop 56 px up and covered
       two of the three buttons. The corner's blocks start past it (--hud-end), so nothing but the plan stands under it. A phone gets the bottom sheet below. */
    .sidelist {
      position: absolute;
      inset-inline-end: ${HUD_EDGE}px;
      inset-block: ${HUD_EDGE}px var(--hud-list-bottom, ${HUD_BELOW_LIST}px);
      inline-size: 236px;
      z-index: var(--sw-z-map-ui);
      background: var(--sw-menu-surface);
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-md);
      box-shadow: var(--sw-shadow-2);
      display: flex;
      flex-direction: column;
      overflow: hidden;
      font-size: var(--sw-fs-sm);
    }
    .sidelist .sh {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 8px 10px;
      border-block-end: 1px solid var(--sw-border);
      font-weight: var(--sw-fw-semibold);
    }
    .sidelist .sh .grow {
      flex: 1;
    }
    .sidelist .body {
      overflow: auto;
      padding: 4px 0 8px;
    }
    .sidelist .grp {
      padding: 8px 10px 2px;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
      text-transform: none;
    }
    .sidelist button.it {
      display: flex;
      align-items: center;
      gap: 8px;
      inline-size: 100%;
      padding: 6px 10px;
      border: 0;
      background: none;
      color: var(--sw-text);
      font: inherit;
      text-align: start;
      cursor: pointer;
    }
    .sidelist button.it.on {
      background: var(--sw-surface-3);
    }
    .sidelist button.it:focus-visible {
      outline: 2px solid var(--sw-accent);
      outline-offset: -2px;
    }
    .sidelist .dot {
      inline-size: 8px;
      block-size: 8px;
      border-radius: 50%;
      background: var(--dot, var(--sw-text-3));
      flex: none;
    }
    .sidelist .nm {
      flex: 1;
      min-inline-size: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .sidelist .st {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
    }
    /* the caption of the row under the pointer or selected stands on the row's own wash (surface-3): the body ink keeps it at 4.5:1 in every skin */
    .sidelist button.it.on .st {
      color: var(--sw-text);
    }
    @media (max-width: 720px) {
      .sidelist {
        inline-size: min(236px, 70vw);
      }
    }
    .pickbar .saved {
      flex-basis: 100%;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
    }
    .pickbar .saved a {
      color: var(--sw-accent-text);
    }
    .saveform {
      display: flex;
      flex-direction: column;
      gap: 10px;
      min-inline-size: min(480px, 80vw);
      font-size: var(--sw-fs-sm);
    }
    .saveform .row {
      display: flex;
      gap: 12px;
    }
    .saveform .note {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    .saveform .err {
      color: var(--sw-danger-text);
    }
    .banner {
      position: absolute;
      inset-inline: 12px;
      inset-block-start: 12px;
      z-index: var(--sw-z-map-ui);
      /* the soft state tone laid over the opaque surface: the amber reads, the plan does not show through the text */
      background: linear-gradient(var(--sw-stale-soft), var(--sw-stale-soft)), var(--sw-menu-surface);
      border: 1px dashed var(--sw-stale);
      border-radius: var(--sw-r-md);
      color: var(--sw-text);
    }
    /* MAP-LIVE-STATE-2820: news, not a fault - the plain surface */
    .banner.news {
      /* MAP-NOTE-TOP-2820: it has a button and goes when it is pressed: over the level bar and the floor chip, which lay on the button, and beside the docked list */
      z-index: calc(var(--sw-z-map-ui) + 1);
      inset-inline-end: var(--hud-end, 12px);
      background: var(--sw-menu-surface);
      border: 1px solid var(--sw-border);
    }
    .banner sw-state-panel {
      --sw-accent-soft: transparent;
    }
    .cover {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      background: var(--sw-menu-surface);
      z-index: var(--sw-z-map-ui);
    }
    /* the legend was a white 92 % pill with the light ink of the dark scheme on it (unreadable in dark) and a blur: the opaque surface, in the scheme's own ink */
    .legend {
      position: absolute;
      inset-inline-start: 12px;
      inset-block-end: 12px;
      z-index: var(--sw-z-map-ui);
      display: flex;
      gap: 10px;
      background: var(--sw-menu-surface);
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-pill);
      padding: 3px 10px;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
    }
    .legend span {
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }
    .legend i {
      inline-size: 9px;
      block-size: 9px;
      border-radius: 50%;
      background: var(--lg);
      box-shadow: 0 0 0 1px var(--sw-menu-border);
    }
    .meta {
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 4px 10px;
      font-size: var(--sw-fs-xs);
      margin: 0;
    }
    .meta dt {
      color: var(--sw-text-3);
      margin: 0;
    }
    .meta dd {
      margin: 0;
      font-weight: var(--sw-fw-medium);
    }
    .note {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    .note a[data-grant-note-link] {
      color: var(--sw-accent-text, var(--sw-accent));
      text-decoration: underline;
      text-underline-offset: 2px;
    }
    .warn {
      color: var(--sw-danger-text);
      font-size: var(--sw-fs-xs);
    }
    /* DOOR-RESULT-2630: a door opening whose outcome is not known - amber, never the success line's colour */
    .unk {
      color: var(--sw-text);
      background: var(--sw-warning-soft);
      border-radius: var(--sw-r-sm);
      padding: 2px 6px;
      font-size: var(--sw-fs-xs);
    }
    .actrow {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      flex-wrap: wrap;
    }
    .actrow .arg {
      font: inherit;
      font-size: var(--sw-fs-xs);
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-xs);
      padding: 3px 6px;
      background: var(--sw-surface);
      color: var(--sw-text);
      max-inline-size: 110px;
    }
    .actrow input.arg[type='number'] {
      inline-size: 72px;
    }
    .actrow .argwrap {
      display: inline-flex;
      align-items: center;
      gap: 2px;
    }
    .actrow .unit {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    .statusrow {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    /* HA entity card (R3): state first, actions as big buttons, details folded */
    .ecard {
      display: grid;
      gap: 10px;
    }
    .estate {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 12px;
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-2);
      border: 1px solid var(--sw-border);
    }
    .estate.live {
      background: color-mix(in srgb, var(--sw-accent) 10%, var(--sw-surface));
      border-color: color-mix(in srgb, var(--sw-accent) 35%, var(--sw-border));
    }
    .estate .esub {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    .eactions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .eactions .actrow sw-button {
      min-inline-size: 110px;
    }
    .rename {
      display: flex;
      gap: 6px;
      align-items: center;
    }
    .rename input {
      flex: 1;
      font: inherit;
      padding: 6px 8px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-xs);
      background: var(--sw-surface);
      color: inherit;
    }
    details.more summary {
      cursor: pointer;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    details.more .meta {
      margin-block-start: 6px;
    }
    .off {
      aspect-ratio: 16 / 9;
      background: var(--sw-surface-3);
      border-radius: var(--sw-r-sm);
      display: grid;
      place-items: center;
      color: var(--sw-text-2);
      text-align: center;
      padding: 10px;
      font-size: var(--sw-fs-xs);
    }
    .off sw-icon {
      margin-block-end: 4px;
      color: var(--sw-text-3);
    }
    .sidelist .grab {
      display: none;
      justify-content: center;
      align-items: center;
      block-size: 22px;
      border: 0;
      background: transparent;
      cursor: pointer;
      touch-action: manipulation;
    }
    .sidelist .grab span {
      inline-size: 40px;
      block-size: 4px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-border-strong);
    }
    @media (max-width: 767px) {
      .head {
        padding: 12px 12px 8px;
      }
      .head.lead-head {
        padding-inline-start: calc(12px + var(--sw-lead-reserve, 0px));
      }
      .stage {
        margin: 0;
        border-radius: 0;
        border-inline: 0;
        box-shadow: none;
      }
      .legend {
        display: none;
      }
      /* K88 phone pass (mobile audit rec. 5): the scrolling tool row fades at both edges instead of cutting a button */
      .tools {
        /* a mask reads only alpha: black is the opaque stop, not a colour of the page */
        -webkit-mask-image: linear-gradient(to right, transparent, black 18px, black calc(100% - 18px), transparent);
        mask-image: linear-gradient(to right, transparent, black 18px, black calc(100% - 18px), transparent);
        padding-inline: 14px;
        scrollbar-width: none;
      }
      .tools::-webkit-scrollbar {
        display: none;
      }
      /* K88 phone pass (mobile audit rec. 2): the side list is a bottom sheet that leaves most of the map visible */
      .sidelist {
        inset: auto 0 0 0;
        inline-size: auto;
        max-inline-size: none;
        block-size: 38%;
        border-radius: var(--sw-r-lg) var(--sw-r-lg) 0 0;
        border-block-end: 0;
        transition: block-size 0.2s ease;
      }
      .sidelist.tall {
        block-size: 78%;
      }
      /* the eye-level walk keeps its own bottom row (the phone's one-row sheet, the floating bar of a wider view): the list's sheet stands above it */
      .stage[data-corner='minimap'] .sidelist {
        inset-block-end: calc(${HUD_WALK_SHEET}px + env(safe-area-inset-bottom, 0px));
      }
      .sidelist .grab {
        display: flex;
      }
      .sidelist .sh {
        padding-block: 4px 8px;
      }
      /* the selection bar as one thin scrolling row (rec. 2) */
      .pickbar {
        flex-wrap: nowrap;
        overflow-x: auto;
        inset-block-start: 8px;
        padding: 6px 8px;
        scrollbar-width: none;
      }
      .pickbar > * {
        flex: none;
      }
      .floorstrip {
        inset-inline-start: 8px;
        inset-block-start: 48px;
      }
      .floorstrip button {
        inline-size: 52px;
        padding: 4px 2px;
      }
      .floorstrip .fs-name {
        display: none;
      }
    }
    /* K88 phone pass (mobile audit rec. 3): a short landscape viewport keeps the map, drops the title block */
    @media (max-height: 500px) {
      .head {
        padding: 6px 12px 4px;
        gap: 4px 8px;
        align-items: center;
        flex-wrap: nowrap;
      }
      .head.lead-head {
        padding-inline-start: calc(12px + var(--sw-lead-reserve, 0px));
      }
      .crumbs,
      .sub,
      .legend,
      .tools .layers,
      .tools sw-field,
      .tools sw-button[icon='edit'] {
        display: none;
      }
      /* AUDIT30-I4: the tools sit in sw-page's actions (content-sized): capped so the title row stays one line */
      .tools {
        flex-wrap: nowrap;
        overflow-x: auto;
        max-inline-size: 60vw;
      }
      sw-page.fpage {
        --sw-h1: var(--sw-fs-lg);
      }
      .stage {
        min-block-size: 200px;
        margin: 0;
        border-radius: 0;
      }
    }
    /* K88: the selected room's card */
    .roomcard {
      position: absolute;
      inset-inline-start: 12px;
      inset-block-end: 56px;
      z-index: var(--sw-z-map-ui);
      inline-size: 240px;
      max-inline-size: calc(100% - 24px);
      /* the selected room's card hangs over the plan like a popover: opaque, never see-through (owner 2026-10-13) */
      background: var(--sw-menu-surface);
      border: 1px solid var(--sw-menu-border);
      border-radius: var(--sw-r-md);
      box-shadow: var(--sw-shadow-3);
      padding: 8px 12px 10px;
      font-size: var(--sw-fs-sm);
    }
    .roomcard .rc-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .roomcard .rc-sub {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
      margin-block-start: 2px;
    }
    .roomcard .rc-open {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      margin-block-start: 8px;
      color: var(--sw-accent-text, var(--sw-accent));
      font-weight: var(--sw-fw-semibold);
      text-decoration: none;
    }
    /* K88 3D round 2: the floor strip beside the 3D view */
    .floorstrip {
      position: absolute;
      inset-inline-start: 12px;
      inset-block-start: 56px;
      z-index: var(--sw-z-map-ui);
      display: flex;
      flex-direction: column;
      gap: 4px;
      background: var(--sw-menu-surface);
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-md);
      padding: 4px;
      box-shadow: var(--sw-shadow-2);
    }
    .floorstrip button {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 2px;
      inline-size: 72px;
      padding: 6px 4px;
      border: 1px solid transparent;
      border-radius: var(--sw-r-sm);
      background: transparent;
      color: var(--sw-text-2);
      cursor: pointer;
      font: inherit;
      font-size: var(--sw-fs-xs);
    }
    .floorstrip button.on {
      border-color: var(--sw-accent);
      color: var(--sw-text);
      background: var(--sw-accent-soft);
    }
    .floorstrip button[disabled] {
      opacity: 0.45;
      cursor: default;
    }
    .floorstrip .fs-short {
      font-weight: var(--sw-fw-bold);
      font-size: var(--sw-fs-md);
      direction: ltr;
    }
    .floorstrip .fs-name {
      max-inline-size: 64px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .floorstrip .fs-dots {
      display: flex;
      gap: 3px;
      min-block-size: 6px;
    }
    .floorstrip .fs-dots i {
      inline-size: 6px;
      block-size: 6px;
      border-radius: 50%;
      background: var(--sw-text-3);
    }
    .floorstrip .fs-dots i.lit {
      background: var(--sw-map-lit);
    }
    .floorstrip .fs-dots i.presence {
      background: var(--sw-map-presence);
    }
    .floorstrip .fs-dots i.open {
      background: var(--sw-danger);
    }
    /* K88: hosted inside another screen */
    :host([embedded]) .head {
      padding: 6px 8px 4px;
    }
    :host([embedded]) .stage {
      margin: 0;
      min-block-size: 280px;
    }
    :host([compact]) .stage {
      min-block-size: 240px;
    }
    :host([compact]) .legend,
    :host([compact]) .tools .layers,
    :host([embedded]) .floorbtns,
    :host([embedded]) .floorstrip,
    :host([embedded]) .crumbs {
      display: none; /* hosted: the host screen chooses the floor; the map's own floor controls would leave it */
    }

    /* ---- R5-MAPS-297 (impeccable bolder, the HOMEFABLE hero / card / well pattern) ----
       The stage is the hero object (shadow 2) under a 26/700 title; the HUD panels over it keep the opaque menu surface (owner 2026-10-13)
       with a 14/700 floor chip and a legend in the body ink with 10 px dots. Every "on" state is a FILLED field: an active layer and the
       selected side-list row are the accent field, a lit circuit is the warm lit field over its whole button (not a glowing dot alone).
       Press feedback on pointer-down for every pressable HUD control; hover only with a fine pointer (emil-design-eng, mobile-native). */
    .sub {
      font-weight: var(--sw-fw-medium);
      color: var(--sw-text-2);
    }
    .stage {
      box-shadow: var(--sw-shadow-2);
      /* loop 2: the map ground is a tone step down (the desk); a raster plan sheet floats on it and the opaque HUD panels read as raised */
      --sw-map-bg: var(--sw-surface-3);
      border-color: transparent;
    }
    .floorchip {
      padding: 8px 14px;
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-bold);
      /* loop 2: the "where am I" chip carries a 2 px accent edge and the accent ink - a HUD panel keeps the opaque menu surface
         (owner 2026-10-13, unit-menu-lint rejects an accent fill on a registered panel) */
      background: var(--sw-menu-surface);
      border: 2px solid var(--sw-accent);
      color: var(--sw-accent-text);
      box-shadow: var(--sw-shadow-2);
    }
    .floorchip sw-icon {
      color: inherit;
    }
    .legend {
      padding: 6px 14px;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text);
      font-weight: var(--sw-fw-semibold);
      box-shadow: var(--sw-shadow-2);
    }
    .legend i {
      inline-size: 12px;
      block-size: 12px;
    }
    .crumbs {
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-medium);
    }
    .layers {
      background: var(--sw-surface-2);
      padding: 3px;
      gap: 3px;
    }
    .layers button {
      inline-size: 30px;
      block-size: 28px;
      transition: background var(--sw-t-hover) var(--sw-ease-color), color var(--sw-t-hover) var(--sw-ease-color), transform var(--sw-t-press) var(--sw-ease);
    }
    .layers button.on {
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
      box-shadow: none;
    }
    .layers button,
    .floorbtns button,
    .circuits .circuit,
    .sidelist button.it,
    .floorstrip button,
    .sidelist .grab {
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
      user-select: none;
    }
    .layers button:active,
    .floorbtns button:active,
    .circuits .circuit:active:not(:disabled),
    .sidelist button.it:active,
    .floorstrip button:active:not([disabled]) {
      transform: scale(var(--sw-press-scale));
    }
    .floorbtns button {
      transition: background var(--sw-t-hover) var(--sw-ease-color), color var(--sw-t-hover) var(--sw-ease-color), transform var(--sw-t-press) var(--sw-ease);
    }
    .circuits .circuit {
      transition: background var(--sw-t-hover) var(--sw-ease-color), border-color var(--sw-t-hover) var(--sw-ease-color), transform var(--sw-t-press) var(--sw-ease);
    }
    .circuits .circuit.on {
      /* the lit tone laid over the opaque surface: a circuit switched on must not show the plan through it (--sw-lit-soft alone is alpha 0.32) */
      background: linear-gradient(var(--sw-lit-soft), var(--sw-lit-soft)), var(--sw-menu-surface);
      border-color: color-mix(in srgb, var(--sw-map-lit) 60%, var(--sw-border-strong));
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading);
    }
    .circuits .circuit.on .cnt {
      color: var(--sw-text);
    }
    .sidelist {
      box-shadow: var(--sw-shadow-3);
    }
    .sidelist .sh {
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading);
    }
    .sidelist .grp {
      font-weight: var(--sw-fw-semibold);
    }
    .sidelist button.it {
      transition: background var(--sw-t-hover) var(--sw-ease-color), transform var(--sw-t-press) var(--sw-ease);
    }
    .sidelist button.it.on {
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
      font-weight: var(--sw-fw-semibold);
    }
    .sidelist button.it.on .st {
      color: var(--sw-accent-text);
    }
    /* POLISH4 WP6 (D12): the map is a touch-tablet control screen - hover lives only under a fine pointer, so a tap never leaves a
       sticky wash (it replaces the old ungated :hover + (hover: none) undo pair); the selected row / floor keeps its own fill */
    @media (hover: hover) and (pointer: fine) {
      .crumbs a:hover {
        color: var(--sw-accent-text);
      }
      .sidelist button.it:hover:not(.on) {
        background: var(--sw-surface-3);
      }
      .sidelist button.it:hover:not(.on) .st {
        color: var(--sw-text);
      }
      .roomcard .rc-open:hover {
        text-decoration: underline;
      }
      .floorstrip button:hover:not(.on):not([disabled]) {
        background: var(--sw-surface-2);
      }
    }
    .panel h3 {
      font-size: var(--sw-fs-lg);
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading);
    }
    .panel .prow .lbl {
      font-weight: var(--sw-fw-semibold);
    }
    .roomcard .rc-head strong {
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading);
    }
    .shared-members .sm-head {
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading);
    }
    .estate {
      border: 0;
    }
    .estate.live {
      background: var(--sw-accent-soft);
      box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--sw-accent) 35%, transparent);
    }
    .meta dd {
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading);
    }
  `;

  private onKey = (e: KeyboardEvent) => {
    if (this.embedded && e.key === '3') return; // hosted: the host screen owns the keyboard
    if (e.key === '3' && !e.ctrlKey && !e.metaKey && !e.altKey && !isTypingTarget(e.composedPath()[0])) {
      if (this.confirmSpec || this.saveView || e.repeat) return; // a dialog is open, or the key is held down
      e.preventDefault();
      void this.toggle3d();
      return;
    }
    if (e.key !== 'Escape') return;
    if (this.confirmSpec) return; // the dialog handles its own Escape
    if (this.selectedId) {
      const id = this.selectedId;
      this.close();
      if (!this.shows3d) this.canvas?.focusMarker(id);
    } else if (this.panel) this.panel = false;
  };

  /** UI round 1c: the plan editor is entered from the user menu ("עריכת המפה", shell/screen-edit.ts), not from a button here.
   * The same permission the button had: the floor's own edit right (the static demo has no bundle and offers it too). */
  private offScreenEdit: (() => void) | null = null;

  /** PRESENCE-2280: the building-presence answer (rooms with a tagged sensor get a status chip); null while the module is off or not allowed. */
  @state() private presenceSnap: BuildingSnapshot | null = null;
  private presenceTimer = 0;
  private async loadPresence() {
    try {
      this.presenceSnap = await getBuildingPresence();
    } catch {
      // a failed read keeps the last answer
    }
  }

  connectedCallback() {
    super.connectedCallback();
    if (isApi() && canAnywhere('presence.building.view')) {
      void this.loadPresence();
      this.presenceTimer = window.setInterval(() => { if (!document.hidden) void this.loadPresence(); }, PRESENCE_POLL_MS);
    }
    this.offScreenEdit = registerScreenEdit({ id: 'floor-map-edit', label: tr('עריכת המפה'), icon: 'edit', can: () => !phoneRestricted('structure') && (this.bundle ? this.bundle.permissions.edit : !isApi()), run: () => navigate(`/explore/floors/${this.floorId}/edit`) });
    this.narrow = this.mq.matches;
    this.mq.addEventListener('change', this.onMq);
    window.addEventListener('keydown', this.onKey);
    void this.load();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.clearInterval(this.presenceTimer);
    this.offScreenEdit?.();
    this.offScreenEdit = null;
    window.removeEventListener('keydown', this.onKey);
    this.mq.removeEventListener('change', this.onMq);
    window.clearTimeout(this.sceneTimer);
    this.sceneTimer = 0;
    window.clearTimeout(this.fadeTimer);
    this.fadeTimer = 0;
    window.clearTimeout(this.focusZoomTimer);
    this.focusZoomTimer = 0;
    this.focusZoom = true;
    this.stopWs?.();
    this.stopWs = null;
    this.liveLine.stop();
    this.hudRo?.disconnect();
    this.hudRo = null;
    this.hudKey = '';
  }

  // ---- the HUD layout contract (map/hud-layout.ts)

  private hudKey = '';
  private hudRo: ResizeObserver | null = null;

  /** Write what the HUD's CSS reads onto the stage (see the `.stage` rules): `--hud-end` (what a docked side list / layers list takes at the end
   * edge), `--hud-bottom` (the phone's bottom sheet, which the zoom buttons stand above), `data-corner` (what the 3D element keeps in the top-end
   * corner), `data-hud-row2` and `--hud-bar-h` (the level bar takes a row of its own, measured: needsSecondRow). Runs after every update, but measures
   * only when something that decides it changed, and on every size change of the stage (the browser window, the shell's rail, a font that arrived). */
  private syncHud(force = false): void {
    const stage = this.stage;
    if (!stage) return;
    if (!this.hudRo && typeof ResizeObserver !== 'undefined') {
      this.hudRo = new ResizeObserver(() => this.syncHud(true));
      this.hudRo.observe(stage);
    }
    const b = this.bundle;
    const viewport = window.innerWidth;
    const corner: HudCorner = this.shows3d ? this.corner3d : null;
    const listOn = this.sideList && b?.source === 'api';
    const key = [viewport, corner ?? '-', this.shows3d, listOn, this.panel, this.sheetTall, b?.floorName ?? '', b?.levels.map((l) => `${l.name}${l.elevation_m}`).join(',') ?? '', Object.keys(b?.circuitStates ?? {}).length].join('|');
    if (!force && key === this.hudKey) return;
    this.hudKey = key;
    const end = hudEnd({ sideList: listOn, panel: this.panel, viewport });
    const bar = this.renderRoot.querySelector<HTMLElement>('.levelbar');
    const chip = this.renderRoot.querySelector<HTMLElement>('[data-floorchip]');
    const circuits = this.renderRoot.querySelector<HTMLElement>('[data-circuit-strip]');
    if (bar) this.hudRo?.observe(bar); // its chips can change width on their own (levels renamed, a font arrived)
    const row2 = !!bar && needsSecondRow({ stage: stage.clientWidth, end, bar: this.barLineWidth(bar), chip: chip?.offsetWidth ?? 0, endItem: endItemWidth(corner, circuits?.offsetWidth ?? 0) });
    stage.toggleAttribute('data-hud-row2', row2);
    if (corner) stage.setAttribute('data-corner', corner);
    else stage.removeAttribute('data-corner');
    if (end === HUD_EDGE) stage.style.removeProperty('--hud-end');
    else stage.style.setProperty('--hud-end', `${end}px`);
    const bottom = hudBottom({ sideList: listOn, viewport, tall: this.sheetTall });
    if (bottom) stage.style.setProperty('--hud-bottom', bottom);
    else stage.style.removeProperty('--hud-bottom');
    if (bar) stage.style.setProperty('--hud-bar-h', `${Math.ceil(bar.offsetHeight)}px`); // after data-hud-row2: a wrapped bar is two lines tall
    // the docked list stops above the zoom buttons (2D); the 3D view has none and keeps the constant
    const zoom = !this.shows3d && listOn && end !== HUD_EDGE ? this.canvas?.zoomDockRect() ?? null : null;
    if (zoom) stage.style.setProperty('--hud-list-bottom', `${listBottom(stage.getBoundingClientRect().top + stage.clientTop + stage.clientHeight - zoom.top)}px`);
    else stage.style.removeProperty('--hud-list-bottom');
  }

  /** The level bar's width on one line. The bar in its own row wraps, and a wrapped bar reports its wrapped width: it is measured with the wrapping
   * switched off for the moment (the decision must not depend on the state it decides). */
  private barLineWidth(bar: HTMLElement): number {
    const prev = bar.style.whiteSpace;
    bar.style.whiteSpace = 'nowrap';
    const w = bar.scrollWidth + 2; // + the hairline
    bar.style.whiteSpace = prev;
    return w;
  }

  /** Entity state pushes (scoped server-side to the floors this user may read). */
  private startWs() {
    if (this.stopWs || !isApi()) return;
    this.stopWs = subscribeHa((m) => {
      const b = this.bundle;
      this.lastHeardAt = new Date();
      if (m.type === 'entity_state_changed' && b) {
        const eid = m.entity.entity_id;
        for (const h of this.hearing) h.entities.add(eid);
        const switches = Object.values(b.circuitStates).some((s) => s.entity_id === eid);
        if (!switches && !b.anchors.some((a) => a.resource_type === 'ha_entity' && a.resource_id === eid)) return;
        this.stateNow = Date.now(); // the state layer's instant follows the push (a fade counts from a fresh now)
        this.bundle = {
          ...b,
          anchors: b.anchors.map((a) => (a.resource_type === 'ha_entity' && a.resource_id === eid ? { ...a, entity: { ...(a.entity ?? ({} as HaEntity)), ...m.entity, actions: a.entity?.actions } } : a)),
          // a circuit's switch changed: its lamps follow at once (T085)
          circuitStates: switches ? Object.fromEntries(Object.entries(b.circuitStates).map(([id, s]) => [id, s.entity_id === eid ? { ...s, state: m.entity.state, fresh: m.entity.fresh, available: m.entity.available } : s])) : b.circuitStates,
        };
      } else if (m.type === 'ha_sync_state') this.syncConnected = m.connected;
      else if (m.type === 'heartbeat') {
        this.syncConnected = m.sync.connected;
        if (this.rereadDue) void this.rereadLive();
      } else if (m.type === 'camera_health_changed') {
        for (const h of this.hearing) for (const c of m.cameras) h.cameras.set(c.id, c);
        if (b) this.bundle = withCameraStatus(b, m.cameras);
      } else if (m.type === 'plan_published') {
        if (m.floor_ids.includes(this.floorId)) void this.rereadLive();
      } else if (m.type === 'structure_changed' && m.reason === 'resync') void this.rereadLive(); // messages were lost on the way
    }, (connected) => {
      if (connected) this.lastHeardAt = new Date();
      this.liveLine.socket(connected);
      if (connected) void this.rereadLive(); // what changed between the load (or the fall) and now
    }, undefined, true);
  }

  /** MAP-LIVE-STATE-2820: read the floor again behind the map. The live values go in as they are; another plan does not replace the one on
   * the screen under the viewer's hands - it is offered - except where nobody stands at the screen, or there was no plan to replace. */
  private rereadLive(): Promise<boolean> {
    return this.reads.ask(() => this.readAgain());
  }

  /** False: the floor was not read; the map that is there stays. */
  private async readAgain(): Promise<boolean> {
    const floor = this.floorId;
    this.rereadDue = false;
    const heard = this.listen();
    try {
      const read = await loadMap(floor, false, undefined, true).catch(() => null);
      if (!this.isConnected || floor !== this.floorId) return true;
      const b = this.bundle;
      if (!read || b?.floorId !== floor) {
        this.rereadDue = this.newPlan !== 'loading' && !this.loadError;
        return false;
      }
      if (b.source !== 'api') return true;
      const same = samePlan(b, read);
      if (!same && (b.planStatus === 'none' || this.unattended || this.newPlan === 'loading')) {
        await this.loadFloor(read, heard);
        return true;
      }
      if (this.newPlan !== 'loading') this.newPlan = same ? '' : 'ready';
      this.bundle = withLiveState(b, withCameraStatus(read, [...heard.cameras.values()]), heard.entities);
      return true;
    } finally {
      this.hearing.delete(heard);
    }
  }

  private listen(): Heard {
    const heard: Heard = { cameras: new Map(), entities: new Set() };
    this.hearing.add(heard);
    return heard;
  }

  /** Nobody works at this screen: a browser marked as a wall display, or an account that is only a wall display. */
  private get unattended(): boolean {
    const roles = (session.me?.bindings ?? []).filter((x) => x.effect !== 'deny');
    return isWallDisplay(window.location.hash.split('?')[1] ?? '') || (roles.length > 0 && roles.every((x) => x.role_id === 'kiosk'));
  }

  /** The viewer asked for the new plan. Until it is here, the plan on the screen stays. */
  private async takeNewPlan(): Promise<void> {
    const floor = this.floorId;
    this.newPlan = 'loading';
    const came = await this.rereadLive();
    if (floor === this.floorId && this.newPlan === 'loading') this.newPlan = came ? '' : 'failed';
  }

  /** A camera as the map may draw it now: without the live connection nothing is shown as live. */
  private cameraTone(a: Anchor): StateKind {
    const s = cameraState(a);
    return s === 'live' && this.liveLostAt ? 'stale' : s;
  }

  private cameraStatus(a: Anchor): string | undefined {
    return a.camera?.status === 'online' && this.liveLostAt ? 'unknown' : a.camera?.status;
  }

  private get liveValues(): boolean {
    return this.syncConnected && !this.liveLostAt;
  }

  private renderLiveNote() {
    if (this.liveLostAt)
      return html`<div class="banner" data-live-lost><sw-state-panel compact state="stale" heading=${tr('המידע על המפה לא עדכני')}
        hint=${tr('החיבור נותק. המפה מציגה את המצב שהיה ב־{time}, ותתעדכן לבד כשהחיבור יחזור.', { time: timeText(this.liveLostAt) })}></sw-state-panel></div>`;
    const failed = this.newPlan === 'failed';
    return html`<div class="banner news" data-new-plan><sw-state-panel compact state=${failed ? 'error' : 'empty'} icon="map" heading=${failed ? tr('התוכנית החדשה לא נטענה') : tr('יש תוכנית חדשה')}
      hint=${failed ? tr('המפה הקודמת נשארה על המסך. אפשר לנסות שוב.') : tr('המפה תוחלף רק כשתטענו אותה.')}
      actionLabel=${this.newPlan === 'loading' ? tr('טוען…') : tr('טעינת התוכנית')} @action=${() => { if (this.newPlan !== 'loading') void this.takeNewPlan(); }}></sw-state-panel></div>`;
  }

  protected updated(changed: Map<string, unknown>) {
    this.syncHud();
    this.scheduleFadeTick(this.bundle && this.layers.has('states') ? this.roomStateLayer : null);
    // the setting map.default_view (owner 2026-09-29): a floor opens in 3D once its scene is there (no per-device memory
    // of the last view existed before, and none is added: the toggle still switches for the visit)
    if (default3dDue(this.default3d, this.view3d, this.hasScene)) {
      this.default3d = false;
      void this.toggle3d();
    }
    if (this.view3d) this.loadOtherBundles();
    if (changed.has('picked') || changed.has('multi')) this.syncPicksRoute();
    if (changed.has('floorId') && changed.get('floorId') !== undefined) {
      this.resetFloorState();
      void this.load();
    } else if ((changed.has('focusZone') || changed.has('focusCamera') || changed.has('focusEntity') || changed.has('focusObject')) && this.bundle) {
      void this.applyFocus();
    } else if (changed.has('picksParam') && changed.get('picksParam') !== undefined && this.bundle) {
      this.applyPicksParam(); // Back to an address with another selection (the map's own writes match and change nothing)
    }
  }

  /** 06:DA-1: another floor in the same element. Nothing that names an item of the floor before survives: the open card,
   * the selected room, the focused object, an action's result line, a rename in progress, a notice - and the picked
   * cameras (anchor ids of the floor before, which were then mirrored into the new floor's address). The picking mode
   * itself stays on. An address that carries `picks=` is left alone: applyPicksParam restores its own picks after the load. */
  private resetFloorState() {
    this.selectedId = null;
    this.anchor = null;
    this.selectedZoneId = null;
    this.focusedObjectId = null;
    this.action = null;
    this.renaming = null;
    this.notice = '';
    if (!this.picksParam && this.picked.length) this.picked = [];
  }

  /** 06:MAP-1 a: a notice belongs to the card it was written on - another selection (or none) starts without it. */
  protected willUpdate(changed: Map<string, unknown>) {
    if (changed.has('selectedId') && this.notice) this.notice = '';
    if (changed.has('selectedZoneId') && this.bulkBusy) this.bulkBusy = null;
    if (changed.has('selectedZoneId') && this.bulkResult) this.bulkResult = null; // SCR-52: the "all off" line belongs to its own room
    // MEDIUM-REST-2540 (SCR-17): values typed for one device do not wait for the next card (a pending confirmation keeps its own)
    if (changed.has('selectedId') && Object.keys(this.actionArgs).length) {
      const keep = this.confirmSpec ? `${this.confirmSpec.entityId}|` : null;
      this.actionArgs = keep ? Object.fromEntries(Object.entries(this.actionArgs).filter(([k]) => k.startsWith(keep))) : {};
    }
  }

  // ---- M043: the selection and the view survive a jump to the wall / playback and come back with Back ----

  /** The picked anchor ids as the address carries them; '' outside the picking mode. */
  private picksValue(): string {
    return this.multi ? serializePicks(this.picked) : '';
  }

  /** Mirror the selection into `picks=` without a history entry: Back from the wall or playback lands on this
   * address and applyPicksParam restores the picks. Only on a backend floor (the demo has no picking mode). */
  private syncPicksRoute() {
    if (!isApi() || this.embedded || !this.bundle) return; // before the bundle: the first render must not erase the picks= Back arrived with
    const route = new URL(window.location.href).hash.replace(/^#/, '');
    const [path, query = ''] = route.split('?');
    if (path !== `/explore/floors/${this.floorId}`) return;
    const params = new URLSearchParams(query);
    const value = this.picksValue();
    if ((params.get('picks') ?? '') === value) return;
    if (value) params.set('picks', value);
    else params.delete('picks');
    replaceRoute(path, params);
  }

  /** Enter the picking mode with the anchors `picks=` names (unknown ids are dropped); an empty parameter leaves the
   * selection as it is - the map's own write of '' after "סיום" must not re-enter the mode. */
  private applyPicksParam() {
    const b = this.bundle;
    if (!b || !this.picksParam) return;
    const known = new Set(this.cameraAnchors().map((a) => a.id));
    const ids = parsePicks(this.picksParam, known);
    if (serializePicks(ids) === serializePicks(this.picked) && this.multi) return;
    if (!this.multi) this.setMulti(true);
    this.picked = ids;
  }

  private viewKey(): string {
    return `sw.map.view.${this.floorId}`;
  }

  /** Remember the pan / zoom of this floor for the visit (sessionStorage: a new tab starts fitted). */
  private rememberView() {
    const v = this.canvas?.getView();
    if (!v) return;
    try {
      sessionStorage.setItem(this.viewKey(), JSON.stringify(v));
    } catch {
      /* private mode */
    }
  }

  /** Back to a selection: the plan shows the same place it did when the selection left for the wall / playback. */
  private async restoreView() {
    let raw: string | null = null;
    try {
      raw = sessionStorage.getItem(this.viewKey());
    } catch {
      return;
    }
    if (!raw) return;
    await this.updateComplete;
    const canvas = this.canvas;
    if (!canvas || this.shows3d) return;
    try {
      const v = JSON.parse(raw) as PlanView;
      canvas.setView(v);
    } catch {
      /* a stale value: the fitted view stays */
    }
  }

  /** The cameras next to the picked ones (same room, a room that shares a wall, within reach): a suggestion the
   * operator may add with a click, never an automatic pick and never a claim about who went where. */
  private get adjacentSuggestions(): AdjacentSuggestion[] {
    const b = this.bundle;
    if (!b || !this.multi || !this.picked.length) return [];
    return suggestAdjacent(this.picked, this.cameraAnchors().map((a) => ({ id: a.id, position: a.position })), b.zones.map((z) => ({ id: z.id, name: z.name, polygon: z.polygon }))).slice(0, 8);
  }

  /** Bring a search hit into view once the map is on screen. */
  private async applyFocus() {
    const b = this.bundle;
    if (!b || (!this.focusZone && !this.focusCamera && !this.focusEntity && !this.focusObject)) return;
    await this.updateComplete;
    const canvas = this.shows3d ? undefined : this.canvas; // hidden under the 3D: the selection still applies, the zoom does not
    const z = this.focusZone ? b.zones.find((x) => x.id === this.focusZone) : null;
    if (z) {
      const xs = z.polygon.map((p) => p.x);
      const ys = z.polygon.map((p) => p.y);
      this.selectedZoneId = z.id;
      canvas?.zoomToBox(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys));
    }
    const a = this.focusCamera
      ? b.anchors.find((x) => x.resource_type === 'camera' && x.resource_id === this.focusCamera)
      : this.focusEntity
        ? b.anchors.find((x) => x.resource_type === 'ha_entity' && x.resource_id === this.focusEntity)
        : null;
    if (a) {
      if (canvas) {
        if (this.focusZoom) canvas.zoomToBox(a.position.x - 0.15, a.position.y - 0.15, a.position.x + 0.15, a.position.y + 0.15, 48, 2.2);
        else canvas.centerOn(a.position.x, a.position.y);
        await this.updateComplete;
      }
      const p = canvas?.toScreen(a.position.x, a.position.y) ?? null;
      this.selectedId = a.id;
      this.anchor = p ? { x: p.x, y: p.y } : null;
    }
    if (this.focusObject) {
      const o = this.geometry?.objects.find((x) => x.id === this.focusObject);
      if (!o) return; // the document arrives after the bundle: the geometry load calls applyFocus again
      this.focusedObjectId = o.id;
      canvas?.centerOn(o.position[0], o.position[1]);
    }
  }

  private load(): Promise<boolean> {
    return this.reads.first(() => this.loadFloor().then(() => true));
  }

  /** `ready`: the floor as it was just read (a new plan that is taken in), instead of reading it here; `heard`: what was told since. */
  private async loadFloor(ready?: MapBundle, heard?: Heard): Promise<void> {
    // 06:RACE-1: `stale()` turns true when a newer load started (another floor in the same element). It is asked after every
    // await: an old answer writes nothing, and an old failure cannot blank the newer floor.
    const stale = this.loads.begin();
    this.loadError = '';
    this.newPlan = '';
    try {
      let tree = this.tree ?? (await loadTree());
      if (stale()) return;
      // a floor created after the tree was cached (a hash navigation to it): read the tree again before redirecting
      if (isApi() && this.tree && !findFloor(tree, this.floorId)) {
        tree = await loadTree();
        if (stale()) return;
      }
      this.tree = tree;
      // Links such as the nav entry point at the fixture floor "f0"; with a backend, open the installation's default floor
      // (הגדרות › כללי › מפה › קומת ברירת מחדל) when this user may read it, else their first real floor.
      if (isApi() && !findFloor(tree, this.floorId)) {
        const settings = await productSettings().catch(() => null);
        if (stale()) return;
        const first = entryFloor(tree, settings?.['map.default_floor']);
        if (first && first.id !== this.floorId) {
          navigate(`/explore/floors/${first.id}`);
          return;
        }
        if (!first) {
          // Fresh installation: no site/building/floor yet — say so instead of asking the API for a fixture id.
          this.noFloors = true;
          this.bundle = null;
          return;
        }
      }
      this.noFloors = false;
      this.restoreLayers();
      this.restorePlanImage();
      this.levelFilter = null;
      const read = ready ?? (await loadMap(this.floorId));
      if (stale()) return;
      // NVR-less mode: cameras left over from an earlier NVR (a restored backup, an NVR removed from the options) are not
      // drawn - their live view and history are not available; entities, rooms, structure and the 3D are unaffected.
      // NVRLESS-CAMERAS-2411 (owner answer "א", 08.11): cameras without a recorder ARE drawn (listCameras() returns only them here).
      if (nvrLess() && cap('cameras_available')) {
        const list = await listCameras().catch(() => ({ cameras: [] as { id: string; standalone?: boolean; recorder_id?: string }[] }));
        if (stale()) return;
        this.standaloneIds = new Set(list.cameras.filter(isStandaloneRow).map((c) => c.id));
      } else this.standaloneIds = new Set();
      const loaded = heard ? withHeard(read, this.bundle, heard) : read;
      this.bundle = nvrLess() ? { ...loaded, anchors: mapCameraAnchors(loaded.anchors, false, this.standaloneIds) } : loaded;
      const b = this.bundle;
      void productSettings()
        .then((s) => {
          // the two defaults belong to THIS load. They were guarded by `this.bundle === b`, but every state push replaces the
          // bundle object, so a push that arrived before the settings silently dropped both (06:RACE-1)
          if (!stale()) this.levelFilter = initialLevel(s['plan.levels'], b); // 0.1.89: plan.levels default level, else every level
          if (!stale()) this.default3d = (defaultViewIs3d(s) || this.keep3d()) && !this.view3d;
          this.quality3d = modeFromWire(s['plan.quality']); // auto | full | schematic (map/quality-mode.ts); the viewer's own mode wins in the element
          this.r28 = s as unknown as Record<string, unknown>; // PLAN3D-R28-UI-2433: the round 28 map settings (room pills, room card, spread levels)
          this.presenceFade = parsePresenceFade(s['plan.presence_fade']); // CR-006 1b: off, or the fade window in minutes
          this.liveTransport = effectiveTransport(s);
        })
        .then(() => planViewPrefs())
        .then((p) => { if (p) { this.viewDials = p.effective; this.stillsSite = resolveSite(p.location); } })
        .catch(() => (this.liveTransport = effectiveTransport(null))); // settings unavailable: keep every level shown
      const seq = ++this.geomSeq;
      this.geometry = null;
      void geometryFor(this.bundle).then((g) => {
        if (seq === this.geomSeq) {
          this.geometry = g; // live HA updates replace the bundle object: compare loads, not objects
          void this.maybeAutoBake();
          if (this.focusObject) void this.applyFocus();
        }
      });
      if (this.bundle.source === 'api') {
        this.startWs();
        void loadLibrary(this.bundle.catalogRevision).then((lib) => {
          const l = libraryLookups(lib);
          this.catalogLookup = l.catalogLookup;
          this.catalog3d = l.catalog3d;
          this.materials3d = l.materials3d;
          this.itemNames = l.itemNames;
        }).catch(() => {}); // without the library objects draw as plain boxes
      }
      void this.applyFocus();
      if (this.picksParam) {
        this.applyPicksParam(); // Back from the wall / playback: the same picks and the same place on the plan
        void this.restoreView();
      }
    } catch (err) {
      if (stale()) return; // a newer load owns the screen
      this.loadError = describeError(err);
      this.bundle = null;
    }
  }

  /** Floors of the building this floor belongs to, with a short unique label each (the quick buttons on the map). */
  private get buildingFloors(): { id: string; name: string; short: string; hasPlan: boolean }[] {
    return this.memo('buildingFloors', [this.tree, this.floorId], () => this.computeBuildingFloors());
  }

  private computeBuildingFloors(): { id: string; name: string; short: string; hasPlan: boolean }[] {
    if (this.tree?.source !== 'api') return [];
    for (const s of this.tree.sites) {
      for (const b of s.buildings ?? []) {
        const fl = b.floors ?? [];
        if (!fl.some((f) => f.id === this.floorId)) continue;
        const shorts = fl.map((f) => floorShort(f.name));
        return fl.map((f, i) => ({ id: f.id, name: f.name, hasPlan: f.has_plan, short: shorts.filter((x) => x === shorts[i]).length > 1 ? `${shorts[i]}${i + 1}` : shorts[i] }));
      }
    }
    return [];
  }

  private get floors(): { id: string; name: string; cameraCount: number; hasPlan: boolean }[] {
    return this.memo('floors', [this.tree], () => this.computeFloors());
  }

  private computeFloors(): { id: string; name: string; cameraCount: number; hasPlan: boolean }[] {
    if (this.tree?.source === 'api') {
      return this.tree.sites.flatMap((s) => (s.buildings ?? []).flatMap((b) => (b.floors ?? []).map((f) => ({ id: f.id, name: `${b.name} · ${f.name}`, cameraCount: f.camera_count, hasPlan: f.has_plan }))));
    }
    return demoFloors.map((f) => ({ id: f.id, name: f.name, cameraCount: f.cameraCount, hasPlan: f.hasPlan }));
  }

  private get markers(): PlanMarker[] {
    return this.memo('markers', [this.bundle, this.layers, this.levelFilter, this.screenState, this.liveValues], () => this.computeMarkers());
  }

  private computeMarkers(): PlanMarker[] {
    const b = this.bundle;
    if (!b) return [];
    const stale = this.screenState === 'stale';
    if (b.source === 'demo') {
      const cams: PlanMarker[] = this.layers.has('cameras')
        ? demoCameras.filter((c) => c.floorId === b.floorId).map((c) => ({ id: c.id, kind: 'camera', label: c.name, x: c.x, y: c.y, rotation: c.rotation, fov: c.fov, state: c.state }))
        : [];
      const ents: PlanMarker[] = demoEntities
        .filter((e) => e.floorId === b.floorId)
        .filter((e) => (e.domain === 'lock' && this.layers.has('doors')) || (e.domain === 'light' && this.layers.has('lights')) || (e.domain === 'binary_sensor' && this.layers.has('sensors')))
        .map((e) => ({ id: e.id, kind: e.domain, label: e.name, x: e.x, y: e.y, state: (stale ? 'stale' : 'neutral') as StateKind }));
      return [...cams, ...ents];
    }
    return b.anchors
      .filter((a) => (a.resource_type === 'camera' ? this.layers.has('cameras') : this.layers.has(a.layer_id === 'doors' ? 'doors' : a.layer_id === 'lights' ? 'lights' : 'sensors')))
      .filter((a) => anchorOnLevel(b, a.level_id, this.levelFilter))
      .map((a) => ({
        id: a.id,
        kind: a.resource_type === 'camera' ? 'camera' : entityMarkerKind(a.layer_id, a.entity?.domain),
        label: entityName(a),
        x: a.position.x,
        y: a.position.y,
        rotation: a.rotation_degrees,
        fov: a.field_of_view_degrees ?? undefined,
        radius: a.coverage_radius ?? undefined,
        polygon: a.coverage_polygon ? a.coverage_polygon.map(([x, y]) => ({ x, y })) : undefined,
        labelPos: a.label_pos ?? undefined,
        level: a.level_id ?? null,
        state: a.resource_type === 'camera' ? this.cameraTone(a) : stale ? 'stale' : this.entityTone(a.entity),
      }));
  }

  /** T085: what the object layer needs from the bundle - bound bodies sit on their live anchors, lamps glow by their
   * circuit's switch or their own entity. */
  private get anchorPositions(): Record<string, AnchorPosition> {
    return this.memo('anchorPositions', [this.bundle], () => this.computeAnchorPositions());
  }

  private computeAnchorPositions(): Record<string, AnchorPosition> {
    const out: Record<string, AnchorPosition> = {};
    for (const a of this.bundle?.anchors ?? []) out[`${a.resource_type}:${a.resource_id}`] = { x: a.position.x, y: a.position.y, rotation: a.rotation_degrees };
    return out;
  }

  private get circuitStateMap(): Record<string, string | null> {
    return this.memo('circuitStateMap', [this.bundle], () => this.computeCircuitStateMap());
  }

  private computeCircuitStateMap(): Record<string, string | null> {
    return Object.fromEntries(Object.entries(this.bundle?.circuitStates ?? {}).map(([id, s]) => [id, s.state]));
  }

  private get entityStateMap(): Record<string, string | null> {
    return this.memo('entityStateMap', [this.bundle], () => this.computeEntityStateMap());
  }

  private computeEntityStateMap(): Record<string, string | null> {
    const out: Record<string, string | null> = {};
    for (const a of this.bundle?.anchors ?? []) if (a.resource_type === 'ha_entity') out[a.resource_id] = a.entity?.state ?? null;
    return out;
  }

  // ---- the state layer (CR-006 1b) ----

  /** The openings (gap midpoints) and lamp objects of the published structure, built once per document and plan size. */
  private stateFactsFor(b: MapBundle): NonNullable<typeof this.stateFacts> | null {
    const doc = this.geometry;
    if (!doc) return null;
    // keyed on the library too (06:MAP-1 c): a lamp is a lamp by its library item, and the library can arrive after the structure
    this.stateFacts = stateFactsMemo(this.stateFacts, doc, b.width, b.height, this.catalogLookup);
    return this.stateFacts;
  }

  /** The room state layer of the shown floor for `stateNow` (room-state.ts): the entities of the anchors, the lamp
   * objects and the openings of the structure, the zones as rooms. null when the toggle is off, on a stale screen or
   * without the sync (the pins are dimmed then too), in demo mode, and when the floor has neither zones nor openings.
   * Memoised by identity on what it reads (the bundle - replaced by every push -, the document, the library, the layer set, the
   * instant, the fade, the stale flag): the getter is asked several times per render and computes once. */
  private get roomStateLayer(): RoomStateLayer | null {
    const b = this.bundle;
    if (!b || b.source !== 'api' || !this.layers.has('states')) return null;
    const stale = this.states3dStale;
    const m = this.roomStateMemo;
    if (m && m.bundle === b && m.geometry === this.geometry && m.catalog === this.catalogLookup && m.layers === this.layers && m.now === this.stateNow && m.fade === this.presenceFade && m.stale === stale) return m.layer;
    const layer = stale ? null : this.deriveRoomStates(b);
    this.roomStateMemo = { bundle: b, geometry: this.geometry, catalog: this.catalogLookup, layers: this.layers, now: this.stateNow, fade: this.presenceFade, stale, layer };
    return layer;
  }

  private deriveRoomStates(b: MapBundle): RoomStateLayer | null {
    const facts = this.stateFactsFor(b);
    if (!b.zones.length && !facts?.openings.length) return null;
    const circuits = this.circuitStates3d;
    const states = this.entityStates3d;
    const entities = stateEntitiesOf(b.anchors, states);
    const lamps = stateLampsOf(facts, circuits, states);
    const rooms = stateRoomsOf(b.zones);
    const fallback = fallbackLevelId(this.geometry, b);
    return roomStates({ rooms, entities, openings: facts?.openings ?? [], lamps, size: [b.width, b.height], scaleMPerPx: b.scaleMPerPx, now: this.stateNow, fade: this.presenceFade, levelOf: (id) => id ?? fallback });
  }

  /** While a presence tint is fading, step `stateNow` at the fade's cadence so the tint steps down (and stops when it
   * reached zero: no timer while nothing fades). */
  private scheduleFadeTick(layer: RoomStateLayer | null): void {
    const fading = !!layer && Object.values(layer.rooms).some((r) => r.presenceFade > 0 && !r.presence) || !!layer && Object.values(layer.levels).some((l) => l.presence > 0 && l.presence < 1);
    const step = presenceStepMs(this.presenceFade);
    if (!fading || !step) {
      window.clearTimeout(this.fadeTimer);
      this.fadeTimer = 0;
      return;
    }
    if (this.fadeTimer) return;
    this.fadeTimer = window.setTimeout(() => { this.fadeTimer = 0; this.stateNow = Date.now(); }, step);
  }

  // ---- 3D (T087) ----

  /** The 3D shows no live state on a stale screen or while the Home Assistant sync is down - the 2D dims its entity pins
   * then too (entityTone with fresh && syncConnected). */
  private get states3dStale(): boolean {
    return this.screenState === 'stale' || !this.liveValues;
  }

  /** The entity states the 3D reads: null (unknown) when stale or when the entity itself is not fresh. */
  private get entityStates3d(): Record<string, string | null> {
    return this.memo('entityStates3d', [this.bundle, this.states3dStale], () => this.computeEntityStates3d());
  }

  private computeEntityStates3d(): Record<string, string | null> {
    const stale = this.states3dStale;
    const out: Record<string, string | null> = {};
    for (const a of this.bundle?.anchors ?? []) if (a.resource_type === 'ha_entity') out[a.resource_id] = stale || a.entity?.fresh === false ? null : a.entity?.state ?? null;
    return out;
  }

  /** The circuit switches the 3D reads: null when stale or when the switch is not fresh (its lamps do not glow). */
  private get circuitStates3d(): Record<string, string | null> {
    return this.memo('circuitStates3d', [this.bundle, this.states3dStale], () => this.computeCircuitStates3d());
  }

  private computeCircuitStates3d(): Record<string, string | null> {
    const stale = this.states3dStale;
    return Object.fromEntries(Object.entries(this.bundle?.circuitStates ?? {}).map(([id, c]) => [id, stale || c.fresh === false ? null : c.state]));
  }

  /** The anchor layer switches of the 2D markers, shared by the 3D. */
  private anchorShown(a: { resource_type: string; layer_id: string }): boolean {
    return a.resource_type === 'camera' ? this.layers.has('cameras') : this.layers.has(a.layer_id === 'doors' ? 'doors' : a.layer_id === 'lights' ? 'lights' : 'sensors');
  }

  /** The anchors as the scene builder wants them, filtered by the same layer switches as the 2D markers. A marker the
   * viewer may not see (state "forbidden") is left out: the builder knows no permissions. */
  private get sceneAnchors(): SceneAnchor[] {
    const b = this.bundle;
    if (!b || b.source !== 'api') return [];
    return b.anchors.filter((a) => this.anchorShown(a) && (a.resource_type !== 'camera' || cameraState(a) !== 'forbidden')).map((a) => this.sceneAnchor(a));
  }

  /** One bundle anchor as the builder reads it (the live state from the screen's states). */
  private sceneAnchor(a: MapBundle['anchors'][number]): SceneAnchor {
    const states = this.entityStates3d;
    return {
      id: a.id, resource_type: a.resource_type, resource_id: a.resource_id, x: a.position.x, y: a.position.y, rotation: a.rotation_degrees, fov: a.field_of_view_degrees ?? null, radius: a.coverage_radius ?? null,
      polygon: a.coverage_polygon ?? null, level_id: a.level_id ?? null, layer_id: a.layer_id, label: entityName(a), state: a.resource_type === 'ha_entity' ? states[a.resource_id] ?? null : null,
      online: a.resource_type === 'camera' ? (a.camera && !this.liveLostAt ? a.camera.status === 'online' : null) : null, mount_height_m: a.mount_height_m ?? null, tilt_deg: a.tilt_deg ?? null,
      ...(a.resource_type === 'ha_entity' && a.entity ? { entity_meta: entityMeta(a.entity) } : {}),
    };
  }

  /** CR-006 2a: the floor's control images for a future AI skin - both synthetic states (every light off / on) drawn
   * from the PUBLISHED structure by the 3D element's off-screen level-2 isometric view (skin-control.ts: no labels, no
   * names, no cameras, no live state) and uploaded to the installation only. Nothing is sent to a provider here. */
  private async exportControlImages(): Promise<void> {
    const b = this.bundle;
    const el = this.renderRoot.querySelector('sw-plan-3d') as (HTMLElement & { captureControl(d: SceneDescription): string | null }) | null;
    if (!b || b.source !== 'api' || !this.geometry || !el || this.skinBusy) return;
    this.skinBusy = true;
    try {
      const info = await getFloorSkins(b.floorId);
      if (!info.geometry_key) {
        this.skinNote = tr('לקומה אין מבנה מפורסם — תמונת בקרה נוצרת מהמבנה המפורסם בלבד.');
        return;
      }
      if (b.geometryRef?.doc_hash !== info.doc_hash) {
        this.skinNote = tr('המפה מציגה מבנה שאינו המבנה המפורסם (טיוטה) — תמונת בקרה נוצרת מהמבנה המפורסם בלבד.');
        return;
      }
      // no anchors: they are not part of the geometry key (controlSceneInput drops them anyway, and leaves out every
      // camera-bound object - STILLCAM-SKIN: where it stands is that camera's place, and the skin is for every reader)
      const base: SceneInput = { doc: this.geometry, width: b.width, height: b.height, entityStates: {}, circuitStates: {}, catalog: this.catalog3d, anchors: [],
        zones: sceneZonesOf(b.zones) };
      let identical = 0;
      for (const state of CONTROL_STATES) {
        const png = el.captureControl(controlDescription(buildScene(controlSceneInput(base, state)), state));
        if (!png) throw new Error(tr('צילום תמונת הבקרה נכשל (WebGL).'));
        if ((await uploadControlImage(b.floorId, state, info.geometry_key, png)).identical) identical++;
      }
      this.skinNote = tr('תמונות הבקרה (אורות כבויים / דולקים) נשמרו במתקן בלבד{v}; שום דבר לא נשלח לספק.', { v: identical === CONTROL_STATES.length ? tr(' — זהות לשמורות') : '' });
    } catch (err) {
      this.skinNote = describeError(err);
    } finally {
      this.skinBusy = false;
    }
  }

  /** What the scene reads from the bundle apart from the live states. A state push replaces the bundle and its anchor
   * list but keeps every value here, so it never counts as a structural change. */
  private sceneStructureKeys(b: MapBundle): unknown[] {
    const anchors = b.source === 'api'
      ? b.anchors.map((a) => [a.id, a.revision, a.position.x, a.position.y, a.rotation_degrees, a.field_of_view_degrees, a.coverage_radius, a.coverage_polygon?.length, a.level_id, a.layer_id, a.mount_height_m, a.tilt_deg, entityName(a)].join('|')).join(';')
      : '';
    return [b.floorId, b.width, b.height, anchors, b.zones, this.geometry, this.layers, this.catalog3d, this.itemNames, this.screenState];
  }

  /** The live values the scene reads: entity states (doors, lamps, sprites), circuit switches, camera status, and the
   * room state layer (tints, markers, chips - it steps with the presence fade). */
  private sceneStatesKey(b: MapBundle, layer: RoomStateLayer | null): string {
    if (b.source === 'demo') return '';
    const cams = b.anchors.filter((a) => a.resource_type === 'camera').map((a) => `${a.id}:${this.cameraStatus(a) ?? ''}`).join(',');
    const metas = b.anchors.filter((a) => a.resource_type === 'ha_entity' && a.entity).map((a) => [a.id, entityMeta(a.entity)]); // PLAN3D-POLISH-2430: the pill words read the unit / brightness too
    return JSON.stringify([this.entityStates3d, this.circuitStates3d, cams, this.liveValues, layerSignature(layer), metas]); // the signature: never presenceAge (it ticks per second)
  }

  /** The floor has something to show in 3D - a cheap test for the toggle; the scene itself is built only in 3D. */
  private get hasScene(): boolean {
    const b = this.bundle;
    if (!b) return false;
    if (b.source === 'demo') return !!demoFloors.find((f) => f.id === b.floorId)?.hasPlan && demoRooms(b.floorId).length > 0;
    return this.geometry !== null;
  }

  /** The scene of the shown floor with its camera list and hover labels. Called only while the 3D is on screen - the 2D
   * never builds it. Rebuilt at once when what it reads changed; live state changes (a lamp that switches changes its
   * instance group) are collected for 100 ms and built once, so a burst of pushes costs one scene. */
  private scene3d(): SceneBuild | null {
    const b = this.bundle;
    if (!b || !this.hasScene) return null;
    const structureAll = this.sceneStructureKeys(b);
    const structure = [...structureAll, this.levelFilter, this.walk3d, this.real3d]; // the walk world and the realistic part ride on the shown description only (never the strip's)
    const layer = this.roomStateLayer;
    const states = this.sceneStatesKey(b, layer);
    const memo = this.sceneMemo;
    const same = !!memo && memo.structure.length === structure.length && memo.structure.every((k, i) => k === structure[i]);
    const sameAll = !!memo && memo.structureAll.length === structureAll.length && memo.structureAll.every((k, i) => k === structureAll[i]);
    if (memo && same && memo.states === states) return memo;
    if (memo && same && !this.sceneDue) {
      if (!this.sceneTimer) this.sceneTimer = window.setTimeout(() => { this.sceneTimer = 0; this.sceneDue = true; if (this.view3d) this.requestUpdate(); }, 100);
      return memo;
    }
    let base: SceneInput | null = null;
    // a stale screen or a lost Home Assistant sync hands the builder explicit nulls: it draws every live state as
    // unknown, like the dimmed 2D pins (the api branch reads entityStates3d / circuitStates3d, which apply the same rule)
    const stale = this.states3dStale;
    const unknown = (m: Record<string, string | null>) => (stale ? Object.fromEntries(Object.keys(m).map((k) => [k, null])) : m);
    let cameras: { id: string; label: string }[] = [];
    const labels: Record<string, string> = {};
    if (b.source === 'demo') {
      const demo = demoSceneInput(b.floorId);
      const hidden = new Set(demoCameras.filter((c) => c.floorId === b.floorId && c.state === 'forbidden').map((c) => c.id));
      if (demo) base = { ...demo, entityStates: unknown(demo.entityStates), circuitStates: unknown(demo.circuitStates), anchors: demo.anchors.filter((a) => this.anchorShown(a) && !hidden.has(a.id)).map((a) => (stale ? { ...a, state: null } : a)) };
      cameras = this.layers.has('cameras') ? demoCameras.filter((c) => c.floorId === b.floorId && !hidden.has(c.id)).map((c) => ({ id: c.id, label: c.name })) : [];
      Object.assign(labels, demoSceneLabels(b.floorId));
    } else if (this.geometry) {
      base = { doc: this.geometry, width: b.width, height: b.height, anchors: this.sceneAnchors, entityStates: this.entityStates3d, circuitStates: this.circuitStates3d, catalog: this.catalog3d,
        zones: sceneZonesOf(b.zones) };
      cameras = b.anchors.filter((a) => a.resource_type === 'camera' && this.layers.has('cameras') && cameraState(a) !== 'forbidden').map((a) => ({ id: a.id, label: entityName(a) }));
      // hover labels: anchors by their map name, objects by label or library name, zones by name
      Object.assign(labels, hoverLabelsOf(b.anchors, entityName, this.geometry.objects, this.itemNames, b.zones));
    }
    if (!base) return null;
    const layers = { structure: this.layers.has('structure'), objects: this.layers.has('objects'), connectors: this.layers.has('connectors'), zones: this.layers.has('zones') };
    const built = buildScene({ ...base, level: this.levelFilter, layers, roomStates: layer, walk: this.walk3d, realistic: this.real3d, materialsCatalog: this.materials3d });
    // PERF3D-295: a push the 3D does not draw (a meter's reading) builds an equal description: the shown object stays, so the
    // 3D view neither realises its scene again nor re-lays its labels
    const desc = memo && same && sameScene(memo.desc, built) ? memo.desc : built;
    // the strip draws every level from a description keyed on the structure only (without the level filter and without
    // the state layer): a live state push or a level switch keeps the memo's object, so the element's thumbnail cache
    // (keyed on it) is not redrawn - the state dots are drawn over the cached pictures (CR-006 1b)
    const all = memo && sameAll ? memo.all : buildScene({ ...base, level: null, layers, roomStates: null });
    this.sceneMemo = { structure, structureAll, states, desc, all, cameras, labels };
    this.sceneDue = false;
    window.clearTimeout(this.sceneTimer); // a pending state rebuild is part of this one
    this.sceneTimer = 0;
    return this.sceneMemo;
  }

  /** The 3D is on screen (the element's module loaded and the floor has a scene): the 2D canvas stays mounted but hidden
   * underneath (its pan and zoom survive the round trip) and the 2D legend of pin colours steps aside. */
  private get shows3d(): boolean {
    return this.view3d && ((this.threeState === 'ready' && this.hasScene) || this.stillsOnly);
  }

  private get can3d(): boolean {
    return (webglAvailable() && this.hasScene) || this.stillsOnly;
  }

  /** CR-029 S3: no WebGL here, but the shown level has a current still set - the 3D view is the stills. */
  private get stillsOnly(): boolean {
    return !webglAvailable() && hasStills(this.bundle, stillsLevel(this.bundle, this.levelFilter));
  }

  /** CR-029 S4: the walk asks for the walk world (or ended): the next scene is built with it at once, not after the push window. */
  private onWalkChange(on: boolean): void {
    if (this.walk3d === on) return;
    this.walk3d = on;
    this.sceneDue = true;
  }

  private async toggle3d(): Promise<void> {
    if (this.shows3d) {
      this.walk3d = false;
      this.view3d = false;
      await this.updateComplete;
      this.onViewChange(); // the canvas is back: an open card re-anchors at its pin
      return;
    }
    if (!this.can3d || this.threeState === 'loading') return;
    if (this.stillsOnly) {
      this.anchor = null;
      this.view3d = true;
      return;
    }
    if (this.threeState !== 'ready') {
      this.threeState = 'loading';
      const failed = await loadPlan3d();
      if (failed !== null) {
        this.threeState = 'error';
        this.threeError = failed;
        return;
      }
      this.threeState = 'ready';
    }
    if (!this.can3d) return; // the floor changed (or lost its structure) while the chunk loaded
    this.anchor = null; // the 3D has no pin to hang a popover on: an open card continues as a drawer
    this.sceneDue = true; // states that changed while the 2D was shown are built at once, not after the push window
    this.view3d = true;
  }

  /** The shared selection, as the 3D shows it: the pin, else the focused object, else the room. */
  private get sel3d(): string | null {
    return this.selectedId ?? this.focusedObjectId ?? this.selectedZoneId;
  }

  /** A click in the 3D (ruling R-P4-6), mirroring the 2D handlers: a camera or an entity opens its existing card; a lamp
   * of a circuit runs the circuit's existing action (circuitAction + trigger: the strip's route, permission, guards and
   * confirmation) and is selected - when the action is blocked only the selection happens and the strip's disabled
   * button says why; the body of an entity opens that entity's card; a room toggles its selection; the floor clears.
   * While picking cameras (multi) a camera or a room toggles its picks and a lamp neither switches nor selects.
   * Everything else follows the rule shared with the history map and the event page (part-select.boundItemOf): a door or
   * an object bound to an entity opens that entity's card, an unbound object is focused, walls, connectors and unbound
   * openings leave the selection as it is. */
  private onPartSelect(e: CustomEvent<PartSelectDetail>) {
    const { id, kind } = e.detail;
    const b = this.bundle;
    if (!id || !kind || !b) {
      if (this.multi) return; // the 2D keeps the picks on an empty click as well
      this.close();
      this.focusedObjectId = null;
      this.selectedZoneId = null;
      return;
    }
    if (this.multi && kind !== 'zone') {
      const a = b.anchors.find((x) => x.id === id);
      if (kind === 'camera' && a?.resource_type === 'camera') this.togglePick(a.id);
      return;
    }
    if (kind === 'object') {
      const circuit = this.geometry?.circuits.find((k) => k.member_ids.includes(id));
      const s = circuit ? b.circuitStates[circuit.id] : undefined;
      if (s) {
        const act = circuitAction(s, { busy: !!this.action?.busy && this.action.entityId === s.entity_id, stale: this.screenState === 'stale' });
        if (act.spec && !act.blocked) this.trigger(s.entity_id, act.spec);
        this.close();
        this.selectedZoneId = null;
        this.focusedObjectId = id;
        return;
      }
    }
    const t = kind === 'zone' ? null : boundItemOf({ id, kind }, this.geometry, b.anchors);
    if (t && 'anchor' in t) {
      this.selectedZoneId = null;
      this.focusedObjectId = null;
      this.selectedId = t.anchor;
      this.anchor = null; // no pin on screen: the card opens as a drawer
      return;
    }
    if (t) {
      this.close();
      this.selectedZoneId = null;
      this.focusedObjectId = t.object;
      return;
    }
    if (kind === 'zone') {
      if (this.multi) {
        this.pickZone(id);
        return;
      }
      this.focusedObjectId = null;
      this.onZoneSelect(id);
    }
  }

  /** CR-029 S5-B: this browser's wall pins (live / stills, quality, idle seconds) from the route's wall parameters, applied once
   * per address (`?display=wall&plan=stills&quality=schematic&idle=120`; map/wall-plan-mode.ts). */
  private wallSearch: string | null = null;
  private wallPins: WallPins = NO_PINS;
  private wallPinsFor(search: string): WallPins {
    if (search !== this.wallSearch) {
      this.wallSearch = search;
      this.wallPins = applyWallParams(search);
    }
    return this.wallPins;
  }

  // ---- PLAN3D-R28-UI-2433 (round 28): the room pills, the room card, the spread levels ----

  /** The level a zone or anchor without one stands on (the floor's default level). */
  private get fallbackLevel(): string {
    return fallbackLevelId(this.geometry, this.bundle);
  }

  /** The anchor as the room summaries read it: the live state and the UI's own state words. */
  private pillAnchor(a: MapBundle['anchors'][number], states: Record<string, string | null>): PillAnchor {
    const st = states[a.resource_id] ?? null;
    return {
      id: a.id, resource_id: a.resource_id, domain: a.entity?.domain ?? a.resource_id.split('.')[0] ?? '', device_class: a.entity?.device_class ?? null, layer_id: a.layer_id, label: entityName(a), state: st,
      words: a.entity && st !== null ? stateLabel({ ...a.entity, state: st }) : '', x: a.position.x, y: a.position.y, level_id: a.level_id ?? null,
    };
  }

  /** Every room of the floor with what its devices say (map/room-pills.ts). Memoised on the bundle (a push replaces it), the state
   * layer and the layer switches. Empty in demo mode, without zones, or with the room names layer off. */
  private get roomSummaries(): RoomSummary[] {
    const b = this.bundle;
    if (!b || b.source !== 'api' || !this.layers.has('zones') || !b.zones.length) return [];
    const layer = this.roomStateLayer;
    const m = this.roomsMemo;
    if (m && m.bundle === b && m.layer === layer && m.layers === this.layers) return m.rooms;
    const states = this.entityStates3d;
    const anchors = b.anchors.filter((a) => a.resource_type === 'ha_entity' && this.anchorShown(a)).map((a) => this.pillAnchor(a, states));
    const fb = this.fallbackLevel;
    const rooms = summarizeRooms(sceneZonesOf(b.zones), anchors, layer, (id) => id ?? fb);
    this.roomsMemo = { bundle: b, layer, layers: this.layers, rooms };
    return rooms;
  }

  /** "every level" with more than one level, in 3D and not walking: the spread / building view applies. */
  private get stackShown(): boolean {
    return this.levelFilter === null && (this.bundle?.levels.length ?? 0) > 1 && !this.walk3d;
  }

  /** The 3D inputs of round 28 from the built description: spread (or not), the rooms' names / readings taken over by their
   * pills, the pills, their anchor points (also in the per-device mode: the room card centres on them), the level tags. */
  private r28View(desc: SceneDescription, b: MapBundle) {
    const prefs = pillPrefsOf(this.r28);
    const rooms = this.roomSummaries;
    const spread = this.stackShown && this.stackMode === 'open';
    const key = [desc, rooms, prefs.mode, prefs.quiet, spread, this.stackFocus, this.stackShown, b.levels];
    const m = this.r28Memo;
    if (m && m.key.length === key.length && m.key.every((k, i) => k === key[i])) return m.out;
    const shown = spread ? spreadDescription(desc, this.stackFocus) : desc;
    const g = groupDescription(shown, rooms, prefs);
    const anchors = prefs.mode === 'device' ? groupDescription(shown, rooms, { ...prefs, mode: 'room', quiet: 'name' }).pills : g.pills;
    const fb = this.fallbackLevel;
    const names = new Map(b.levels.map((l) => [l.id, l.name]));
    const tags = this.stackShown ? levelTags(spread ? spreadDescription(desc, null) : desc, names, rooms, spread ? this.stackFocus : null, (id) => id ?? fb) : [];
    const out = { desc: g.desc, pills: g.pills, anchors, tags, spread };
    this.r28Memo = { key, out };
    return out;
  }

  private setStackMode(mode: StackMode): void {
    this.stackMode = mode;
    this.stackFocus = null;
    try {
      localStorage.setItem(STACK_KEY, mode);
    } catch {
      /* storage blocked: the choice holds for the page */
    }
  }

  /** A level tag of the spread building: the first tap focuses (two_tap), the second / "פתח את הקומה" / one_tap enters it. */
  private onStackLevel(d: StackLevelDetail): void {
    const r = d.enter ? { focus: null, enter: d.id } : stackTap(stackPrefsOf(this.r28).pick, this.stackFocus, d.id);
    if (r.enter) {
      this.stackFocus = null;
      this.levelFilter = r.enter;
      return;
    }
    if (this.stackMode !== 'open') this.stackMode = 'open'; // a tag of the building focuses its level in the spread view
    this.stackFocus = r.focus;
  }

  /** The spread / building switch beside the level chips (3D, every level, more than one level). */
  private renderStackSwitch() {
    if (!this.shows3d || !this.stackShown) return nothing;
    const open = this.stackMode === 'open';
    return html`<span class="stackswitch" role="group" aria-label=${tr('פריסת המפלסים')} data-stack-switch>
      <sw-chip icon="cube" data-stack-mode="closed" ?selected=${!open} @click=${() => this.setStackMode('closed')}>${tr('בניין')}</sw-chip>
      <sw-chip icon="layers" data-stack-mode="open" ?selected=${open} @click=${() => this.setStackMode('open')}>${tr('פרוס')}</sw-chip>
    </span>`;
  }

  /** Where the room card stands: a sheet on a phone (and on a tablet with `sheet_tablet`), else the setting's side panel / corner card. */
  private roomCardPlace(): RoomCardPlace {
    const w = (this.renderRoot as ShadowRoot).querySelector<HTMLElement>('[data-stage]')?.clientWidth ?? window.innerWidth;
    const set = this.r28?.['map.room_card_place'];
    if (w <= 700) return 'sheet';
    if (set === 'sheet_tablet' && w <= 1100) return 'sheet';
    return set === 'float' ? 'float' : 'side';
  }

  /** The stage edges the room card covers (the 3D centres the room in the rest). */
  private roomCardInset(place: RoomCardPlace): { left: number; right: number; top: number; bottom: number } {
    const st = (this.renderRoot as ShadowRoot).querySelector<HTMLElement>('[data-stage]');
    const w = st?.clientWidth ?? window.innerWidth;
    const h = st?.clientHeight ?? window.innerHeight;
    if (place === 'sheet') return { left: 0, right: 0, top: 0, bottom: Math.round(h * 0.47) };
    const card = Math.min(place === 'float' ? 320 : 360, w - 24) + 24;
    return { left: card, right: 0, top: 0, bottom: 0 }; // the card stands at the inline end: the left of an RTL page
  }

  /** The room card's model (sw-room-card) for a room: its lights, its climate, its doors / windows / shutters, its cameras. */
  private roomCardModel(z: MapBundle['zones'][number], b: MapBundle): RoomCardModel {
    const fb = this.fallbackLevel;
    const level = z.level_id ?? fb;
    const states = this.entityStates3d;
    const inside = b.anchors.filter((a) => (a.level_id ?? fb) === level && this.anchorShown(a) && pointInPolygon(a.position, z.polygon));
    const st = this.roomStateLayer?.rooms[z.id];
    const sum = this.roomSummaries.find((r) => r.id === z.id);
    const lights: RoomCardLight[] = [];
    const openings: RoomCardOpening[] = [];
    let climate: RoomCardClimate | null = null;
    const specOf = (e: HaEntity | null | undefined, ...ends: string[]): HaActionSpec | null => {
      for (const end of ends) {
        const x = e?.actions?.find((s) => s.id.endsWith(end));
        if (x) return x;
      }
      return null;
    };
    for (const a of inside) {
      if (a.resource_type !== 'ha_entity') continue;
      const e = a.entity;
      const state = states[a.resource_id] ?? null;
      const ent = { id: a.resource_id, domain: e?.domain ?? a.resource_id.split('.')[0] ?? '', device_class: e?.device_class ?? null, layer_id: a.layer_id };
      const words = e && state !== null ? stateLabel({ ...e, state }) : tr('לא ידוע');
      if (isLightEntity(ent)) {
        const on = state === 'on' ? true : state === 'off' ? false : null;
        const spec = on === null ? null : specOf(e, on ? '.turn_off' : '.turn_on', '.toggle');
        lights.push({ entityId: a.resource_id, label: entityName(a), on, spec, forbidden: spec?.granted === false });
      } else if (isOpeningEntity(ent) || ent.domain === 'cover') {
        const spec = ent.domain === 'lock' ? specOf(e, state === 'locked' ? '.unlock' : '.lock') : ent.domain === 'cover' ? specOf(e, state === 'closed' ? '.open_cover' : '.close_cover') : null;
        const icon = ent.domain === 'lock' ? 'lock' : ent.device_class === 'window' ? 'grid' : ent.domain === 'cover' && !DOOR_COVERS.has(ent.device_class ?? '') ? 'menu' : 'door';
        const open = ent.domain === 'lock' ? state === 'unlocked' || state === 'open' : state === 'on' || state === 'open';
        openings.push({ entityId: a.resource_id, label: entityName(a), words, open, icon, spec, forbidden: spec?.granted === false });
      } else if (!climate && ent.domain === 'climate' && e) {
        const at = (e.attributes ?? {}) as Record<string, unknown>;
        const n = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
        const spec = specOf(e, '.set_temperature');
        climate = { entityId: a.resource_id, now: n(at.current_temperature), target: n(at.temperature), step: n(at.target_temp_step) || 0.5, min: n(at.min_temp) ?? 5, max: n(at.max_temp) ?? 35, spec: spec?.granted === false ? null : spec, words };
      }
    }
    if (!climate && st && st.temperature !== null) climate = { entityId: null, now: st.temperature, target: null, step: 1, min: 0, max: 0, spec: null, words: '' };
    const cameras = inside.filter((a) => a.resource_type === 'camera' && a.camera && cameraState(a) !== 'forbidden').map((a) => ({ id: a.camera!.id, label: entityName(a) }));
    const levelName = b.levels.length > 1 ? b.levels.find((l) => l.id === level)?.name ?? b.floorName : b.floorName;
    return {
      id: z.id, name: z.name, levelName, presence: !!st?.presence, quietMin: st && !st.presence && st.presenceAge !== null ? Math.round(st.presenceAge / 60) : null, open: sum?.open ?? st?.openings.length ?? 0,
      lights, climate, openings, cameras, areaHref: z.area_id ? `#/devices/areas/${encodeURIComponent(z.area_id)}` : null,
      busy: this.action?.busy ? this.action.entityId : null, stale: this.screenState === 'stale',
      // DOOR-RESULT-2630: the last door opening of a door in this room, worded by its answer (never "opened")
      doorResult: this.action?.door && openings.some((o) => o.entityId === this.action!.entityId)
        ? { entityId: this.action.entityId, label: openings.find((o) => o.entityId === this.action!.entityId)!.label, text: this.action.door.text, tone: this.action.door.tone, outcome: this.action.door.outcome }
        : null,
    };
  }

  /** A control of the room card: the floor map's own path (trigger: the sensitive-action confirmation, permission, audit). With
   * `map.room_card_confirm` = bulk, closing a shutter asks first too. */
  private onRoomAction(d: RoomCardActionDetail): void {
    if (d.args) for (const [k, v] of Object.entries(d.args)) this.actionArgs = { ...this.actionArgs, [argKey(d.entityId, d.spec.id, k)]: String(v) }; // SCR-17: this entity's own value
    if (!d.spec.sensitive && this.r28?.['map.room_card_confirm'] === 'bulk' && d.spec.id.endsWith('.close_cover')) {
      this.roomConfirm = { label: d.spec.label, items: [{ entityId: d.entityId, spec: d.spec }] };
      return;
    }
    this.trigger(d.entityId, d.spec);
  }

  /** SCR-52: a room's "all off" batch is on its way. */
  private bulkRunning = false;
  /** SCR-52 (owner Q1 a): the selected room's last "all off" left this many of this many devices on (null: all went off / none run). */
  @state() private bulkResult: { failed: number; total: number; unknown?: number } | null = null;
  /** FIX-HOME-MAPS-2570 (MH-04): the zone whose batch is running now, and the note on the card of a room whose own "all off" was refused
   * because of it (nothing is queued and nothing is sent: the person is told, and taps again when the first batch is done). */
  private bulkZone: string | null = null;
  @state() private bulkBusy: 'same' | 'other' | null = null;

  /** "כבה הכול": at once (the recommended rule: lights never ask), or after a confirmation with `map.room_card_confirm` = bulk. */
  private onRoomBulk(d: RoomCardBulkDetail): void {
    if (this.r28?.['map.room_card_confirm'] === 'bulk') {
      this.roomConfirm = d;
      return;
    }
    void this.runBulk(d);
  }

  private async runBulk(d: RoomCardBulkDetail): Promise<void> {
    this.roomConfirm = null;
    // LOWS-FRONTEND-2550 (review SCR-52): one "all off" at a time - a second tap while the first batch is still sending does not start a
    // second batch over the same devices
    // FIX-HOME-MAPS-2570 (MH-04): ... and the person is told so on the room card, never dropped without a word
    if (this.bulkRunning) {
      this.bulkBusy = bulkBusyKind(this.bulkZone, this.selectedZoneId);
      return;
    }
    this.bulkRunning = true;
    this.bulkBusy = null;
    this.bulkResult = null;
    const zone = this.selectedZoneId;
    this.bulkZone = zone;
    let sent = 0;
    let failed = 0;
    let unknown = 0;
    try {
      for (const it of d.items) {
        if (it.spec.sensitive) continue; // a sensitive action never rides in a batch: it has its own confirmation
        sent += 1;
        const o = await this.send(it.entityId, it.spec, true);
        if (o === 'failed') failed += 1;
        else if (o === 'unknown') unknown += 1; // FIX-MH3-2571 (FE3-09): no answer is not "did not go off" - its own amber line
      }
      // owner answer Q1 a: the room card says how many devices did not go off (its own room only)
      if (this.selectedZoneId === zone) this.bulkResult = bulkResultOf(failed, sent, unknown);
    } finally {
      this.bulkRunning = false;
      this.bulkZone = null;
      this.bulkBusy = null;
    }
  }

  private renderRoomConfirm() {
    const c = this.roomConfirm;
    if (!c) return nothing;
    return html`<sw-dialog open heading=${`${c.label}?`} subheading=${c.items.length > 1 ? tr('{itemsCount} התקנים', { itemsCount: c.items.length }) : ''} @close=${() => (this.roomConfirm = null)} data-room-confirm>
      <div style="font-size:var(--sw-fs-sm);line-height:1.5">${tr('הפעולה תבוצע בזהות שלך ותירשם באודיט.')}</div>
      <!-- PHYSICAL-CONFIRM-2540 (review SCR-16): cancel first and focused - a stray or held Enter / Space never runs the devices -->
      <div slot="footer"><sw-button variant="ghost" autofocus data-room-confirm-cancel @click=${() => (this.roomConfirm = null)}>${t('actions.cancel')}</sw-button><sw-button variant="primary" data-room-confirm-run @click=${() => this.runBulk(c)}>${c.label}</sw-button></div>
    </sw-dialog>`;
  }

  private render3d(b: MapBundle) {
    // CR-029 S3: the stills instead of the live 3D - a wall display set to stills, no WebGL, or the live ladder exhausted.
    // CR-029 S5-B: a wall display's live / stills, quality and idle time are this browser's pins over the installation's dials; an
    // idle wall swaps to the slotted still inside the 3D element, which also stops its frame loop (sw-plan-3d idleS).
    const level = stillsLevel(b, this.levelFilter);
    const stills = hasStills(b, level);
    const hash = typeof location !== 'undefined' ? location.hash : '';
    const search = hash.includes('?') ? hash.slice(hash.indexOf('?')) : '';
    const wall = isWallDisplay(search);
    const plan = resolveWallPlan(null, this.wallPinsFor(search), this.viewDials);
    const mode = viewMode({ webgl: webglAvailable(), wallDisplay: wall, wallMode: plan.mode, idle: false, exhausted: this.stillsFallback, hasStills: stills, want3d: true });
    if (mode === 'stills') return renderStills(b, level, this.roomStateLayer, this.viewDials, new Date(), { autoBand: wall, site: this.stillsSite });
    const s = this.scene3d();
    if (!s) return nothing;
    const r = this.r28View(s.desc, b);
    const zone = this.selectedZoneId && !this.multi && !this.embedded ? r.anchors.find((p) => p.id === this.selectedZoneId) : undefined;
    const place = zone ? this.roomCardPlace() : 'side';
    const focus = zone ? { id: zone.id, pos: zone.pos, extent: zone.extent, inset: this.roomCardInset(place) } : null;
    const stackPrefs = stackPrefsOf(this.r28);
    const now = new Date(); // the local date (toISOString is UTC: a day behind in the evening, a day ahead after midnight)
    const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    return html`<sw-plan-3d data-floor-3d .description=${r.desc} .selectedId=${this.sel3d} .preset=${this.preset3d} .frameKey=${r.spread ? `${b.floorId}|spread|${this.stackFocus ?? ''}` : b.floorId} .cameras=${s.cameras} .labels=${s.labels}
      .roomPills=${r.pills} .pillPrefs=${pillPrefsOf(this.r28)} .pillsHidden=${this.stackShown && !(r.spread && this.stackFocus)} .levelTags=${r.tags} .focusRoom=${focus} .stackDark=${r.spread && stackPrefs.backdrop === 'dark'} .stackLight=${r.spread && stackPrefs.backdrop === 'light'}
      @room-open=${(e: CustomEvent<RoomOpenDetail>) => { this.close(); this.focusedObjectId = null; this.selectedZoneId = e.detail.id; }}
      @stack-level=${(e: CustomEvent<StackLevelDetail>) => this.onStackLevel(e.detail)}
      .levels=${b.levels.map((l) => ({ id: l.id, name: l.name, elevation_m: l.elevation_m }))} .activeLevel=${this.levelFilter} .thumbnailScene=${s.all} .qualityDefault=${this.quality3d} .levelDots=${this.roomStateLayer?.levels ?? {}}
      exportName=${`plan-3d-${b.floorName}${this.levelFilter ? `-${this.levelFilter}` : ''}-${stamp}`} @part-select=${(e: CustomEvent<PartSelectDetail>) => this.onPartSelect(e)}
      @level-select=${(e: CustomEvent<LevelSelectDetail>) => (this.levelFilter = e.detail.id)}
      @hud-corner=${(e: CustomEvent<HudCornerDetail>) => { this.corner3d = e.detail.corner; }}
      .walkable=${!r.spread} @walk-change=${(e: CustomEvent<WalkChangeDetail>) => this.onWalkChange(e.detail.on)}
      @realistic-change=${(e: CustomEvent<RealisticChangeDetail>) => { if (this.real3d !== e.detail.on) { this.real3d = e.detail.on; this.sceneDue = true; } }}
      .stillsAvailable=${stills} @stills-fallback=${() => { this.stillsFallback = true; }}
      .idleS=${wall ? plan.idleS : 0} .changeKey=${wall ? this.planChangeKeyOf(b) : ''} .qualityForce=${wall ? plan.quality : null}
      @floor-request=${(e: CustomEvent<FloorRequestDetail>) => { if (e.detail.floorId !== this.floorId && this.floors.some((f) => f.id === e.detail.floorId)) navigate(`/explore/floors/${e.detail.floorId}`); }}>
      ${wall && stills ? renderStills(b, level, this.roomStateLayer, this.viewDials, new Date(), { slot: 'idle-still', autoBand: true, site: this.stillsSite }) : nothing}
    </sw-plan-3d>`;
  }

  /** CR-029 S5-B: what the plan shows of the devices, as one string - an idle wall wakes when it changes (plan-change-key.ts). */
  private planChangeKeyOf(b: MapBundle): string {
    const cameras: Record<string, string> = {};
    for (const a of b.anchors) if (a.resource_type === 'camera') cameras[a.id] = this.cameraStatus(a) ?? '?';
    return planChangeKey({ layer: this.roomStateLayer, circuits: this.circuitStates3d, cameras });
  }

  /** Items per layer for the panel (M07: counts next to every toggle). */
  private layerCounts(): Record<Layer, number> {
    const b = this.bundle;
    const layer = this.roomStateLayer;
    const out: Record<Layer, number> = { cameras: 0, doors: 0, lights: 0, sensors: 0, zones: b?.zones.length ?? 0, structure: this.geometry?.walls.length ?? 0, photo: b?.floorImages ? (b.floorImages.on ? 2 : 1) : 0,
      objects: this.geometry?.objects.length ?? 0, connectors: this.geometry?.connectors.length ?? 0,
      states: layer ? Object.values(layer.rooms).filter((r) => r.lit || r.presenceFade > 0 || r.openings.length || r.temperature !== null).length + (layer.openOpenings.length ? 1 : 0) : 0 };
    if (!b) return out;
    if (b.source === 'demo') {
      out.cameras = demoCameras.filter((c) => c.floorId === b.floorId).length;
      for (const e of demoEntities.filter((x) => x.floorId === b.floorId)) {
        if (e.domain === 'lock') out.doors++;
        else if (e.domain === 'light') out.lights++;
        else out.sensors++;
      }
      return out;
    }
    for (const a of b.anchors) {
      if (a.resource_type === 'camera') out.cameras++;
      else if (a.layer_id === 'doors') out.doors++;
      else if (a.layer_id === 'lights') out.lights++;
      else out.sensors++;
    }
    return out;
  }

  /** Name of the zone a pin sits in (M06: "קומה 2 / ליד המעליות"). */
  private zoneOf(a: Anchor): string | null {
    const z = this.bundle?.zones.find((zone) => pointInPolygon(a.position, zone.polygon));
    return z?.name ?? null;
  }

  private toggleLayer(layer: Layer) {
    const next = new Set(this.layers);
    if (next.has(layer)) next.delete(layer);
    else next.add(layer);
    this.setLayers(next);
  }

  /** Layer state is remembered per floor in this browser (M07: "מצב שכבות נשמר עם התצוגה"); never on the server.
   * '-structure' (and, since T085, '-objects' / '-connectors') records an explicit "off": lists stored before those layers
   * existed must still show them. */
  private setLayers(next: Set<Layer>) {
    this.layers = next;
    try {
      const stored: string[] = [...next];
      for (const id of LATE_LAYERS) if (!next.has(id)) stored.push(`-${id}`);
      localStorage.setItem(`sw.floor.layers.${this.floorId}`, JSON.stringify(stored));
    } catch {
      /* private mode or blocked storage: the choice lives for this page only */
    }
  }

  /** The stored layer set of this floor, or every layer when nothing usable is stored (06:MAP-1 b: before, a floor with no
   * stored list kept the set of the floor shown before - and the next toggle saved that set under this floor's key). */
  private restoreLayers() {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(`sw.floor.layers.${this.floorId}`);
    } catch {
      /* private mode or blocked storage: the defaults */
    }
    const next = restoredLayers(raw);
    // the same set stays the same object: the memos keyed on it (markers, room states, the scene) are not thrown away
    if (next.size !== this.layers.size || [...next].some((l) => !this.layers.has(l))) this.layers = next;
  }

  /** The plan picture switch, per floor in this browser (key apart from the layer list: it is not an anchor layer). */
  private setPlanImage(on: boolean) {
    this.planImage = on;
    writePlanImage('floor', this.floorId, on);
  }

  /** A floor never switched shows its picture. */
  private restorePlanImage() {
    this.planImage = readPlanImage('floor', this.floorId);
  }

  // ---- multi-camera selection (T043) ----

  private cameraAnchors() {
    return (this.bundle?.anchors ?? []).filter((a) => a.resource_type === 'camera' && this.layers.has('cameras'));
  }

  private togglePick(anchorId: string) {
    this.picked = this.picked.includes(anchorId) ? this.picked.filter((x) => x !== anchorId) : [...this.picked, anchorId];
  }

  private pickedCameraIds(): string[] {
    const by = new Map((this.bundle?.anchors ?? []).map((a) => [a.id, a.resource_id]));
    return this.picked.map((id) => by.get(id)).filter((x): x is string => !!x);
  }

  private setMulti(on: boolean) {
    this.multi = on;
    this.picked = [];
    this.saveView = null;
    this.savedView = null;
    if (on) this.close();
    if (on && this.narrow) {
      this.sideList = false; // a phone shows one floating sheet at a time (they share the same corner)
      this.panel = false;
    }
  }

  /** Rectangle selection from the canvas: the cameras inside the box join the selection (T043). */
  private addPicks(ids: string[]) {
    const cams = new Set(this.cameraAnchors().map((a) => a.id));
    const add = ids.filter((id) => cams.has(id) && !this.picked.includes(id));
    if (add.length) this.picked = [...this.picked, ...add];
  }

  /** A click on a room while picking toggles every camera placed inside it (T043 "room"). */
  private pickZone(zoneId: string) {
    const z = this.bundle?.zones.find((x) => x.id === zoneId);
    if (!z) return;
    const inside = this.cameraAnchors().filter((a) => pointInPolygon(a.position, z.polygon)).map((a) => a.id);
    if (!inside.length) return;
    const all = inside.every((id) => this.picked.includes(id));
    this.picked = all ? this.picked.filter((id) => !inside.includes(id)) : [...this.picked, ...inside.filter((id) => !this.picked.includes(id))];
  }

  /** One chip per room that holds cameras (2.4): picking a room by name never needs a click inside a concave shape. */
  private roomChips() {
    const b = this.bundle;
    if (!b) return nothing;
    const cams = this.cameraAnchors();
    const rooms = b.zones.map((z) => ({ z, ids: cams.filter((a) => pointInPolygon(a.position, z.polygon)).map((a) => a.id) })).filter((r) => r.ids.length);
    if (!rooms.length) return nothing;
    return html`<span class="roomchips" data-room-chips>${rooms.map((r) => html`<sw-chip icon="layers" data-room-chip=${r.z.id} ?selected=${r.ids.every((id) => this.picked.includes(id))} @click=${() => this.pickZone(r.z.id)}>${r.z.name} (${r.ids.length})</sw-chip>`)}</span>`;
  }

  /** Side list (2.10): cameras and HA entities on this plan; a click zooms to the pin and opens its card. */
  /** The layers panel, the side list and the camera picker float over the same part of the map: on a phone only one is open. */
  private togglePanel() {
    this.panel = !this.panel;
    if (this.panel && this.narrow) this.sideList = false;
  }

  private toggleSideList() {
    this.sideList = !this.sideList;
    if (this.sideList && this.narrow) {
      this.panel = false;
      if (this.multi) this.setMulti(false);
    }
    try {
      localStorage.setItem('sw.map.sidelist', this.sideList ? '1' : '0');
    } catch {
      /* private mode */
    }
  }

  private async jumpTo(a: Anchor) {
    if (a.resource_type === 'camera') {
      this.focusCamera = a.resource_id;
      this.focusEntity = '';
    } else {
      this.focusEntity = a.resource_id;
      this.focusCamera = '';
    }
    this.focusZone = '';
    if (this.multi && a.resource_type === 'camera') {
      this.togglePick(a.id);
      return;
    }
    this.focusZoom = this.jumpZoom;
    await this.applyFocus();
    // the focus properties re-trigger applyFocus on the next update: keep the choice for that pass, then back to the default
    // one timer (06:TIMER-1): a second jump inside the window restarts it instead of being cut short by the first one's
    window.clearTimeout(this.focusZoomTimer);
    this.focusZoomTimer = window.setTimeout(() => { this.focusZoomTimer = 0; this.focusZoom = true; }, 900);
  }

  private setJumpZoom(on: boolean) {
    this.jumpZoom = on;
    try {
      localStorage.setItem('sw.map.jumpzoom', on ? '1' : '0');
    } catch {
      /* private mode */
    }
  }

  private renderSideList() {
    const b = this.bundle;
    if (!b || !this.sideList || b.source !== 'api') return nothing;
    const cams = b.anchors.filter((a) => a.resource_type === 'camera');
    const ents = b.anchors.filter((a) => a.resource_type === 'ha_entity');
    const domains: Record<string, string> = { light: tr('תאורה'), switch: tr('מפסקים'), lock: tr('מנעולים'), binary_sensor: tr('חיישנים'), sensor: tr('חיישנים'), cover: tr('תריסים'), climate: tr('מיזוג'), media_player: tr('מדיה'), alarm_control_panel: tr('אזעקה') };
    const groups = new Map<string, Anchor[]>();
    for (const a of ents) {
      const d = a.entity?.domain ?? a.resource_id.split('.')[0];
      groups.set(d, [...(groups.get(d) ?? []), a]);
    }
    const dotOf = (a: Anchor) => (a.camera ? (this.cameraStatus(a) === 'online' ? 'var(--sw-success)' : a.camera.status === 'offline' ? 'var(--sw-danger)' : 'var(--sw-text-3)') : a.entity?.state === 'on' || a.entity?.state === 'unlocked' || a.entity?.state === 'open' ? 'var(--sw-accent)' : 'var(--sw-text-3)');
    return html`<div class="sidelist ${this.sheetTall ? 'tall' : ''}" data-sidelist data-sheet-tall=${this.sheetTall ? '1' : nothing}>
      <button class="grab" data-sheet-grab aria-label=${this.sheetTall ? tr('הקטן את הרשימה') : tr('הגדל את הרשימה')} @click=${() => (this.sheetTall = !this.sheetTall)}><span></span></button>
      <div class="sh"><sw-icon name="list" size=${14}></sw-icon>${tr('על התוכנית')}<span class="grow"></span><sw-button variant="ghost" size="sm" iconOnly icon="close" label=${tr('סגור')} @click=${() => this.toggleSideList()}></sw-button></div>
      <label class="jz" data-jump-zoom-row><sw-toggle size="sm" labelHidden in-label label=${tr('זום בקפיצה לרכיב')} data-jump-zoom .checked=${this.jumpZoom} @change=${(e: Event) => this.setJumpZoom(toggled(e))}></sw-toggle> ${tr('זום בקפיצה לרכיב')}</label>
      <div class="body">
        ${this.embedded ? nothing : html`<div class="grp">${tr('קומות')}</div>
        ${this.floors.map((f) => html`<button class="it ${f.id === this.floorId ? 'on' : ''}" data-side-floor=${f.id} @click=${() => { if (f.id !== this.floorId) navigate(`/explore/floors/${f.id}`); }}>
          <sw-icon name="building" size=${12}></sw-icon><span class="nm">${bidi(f.name)}</span><span class="st">${tr('{cameraCount} מצלמות{v}', { cameraCount: f.cameraCount, v: f.hasPlan ? '' : tr(' · אין תוכנית') })}</span></button>`)}`}
        <div class="grp">${tr('מצלמות ({camsCount})', { camsCount: cams.length })}</div>
        ${cams.map((a) => html`<button class="it ${this.selectedId === a.id || this.picked.includes(a.id) ? 'on' : ''}" data-side-camera=${a.resource_id} @click=${() => this.jumpTo(a)}>
          <span class="dot" style="--dot:${dotOf(a)}"></span><span class="nm">${a.camera?.name ?? a.label ?? a.resource_id}</span><span class="st">${this.cameraStatus(a) === 'online' ? tr('חיה') : a.camera?.status === 'offline' ? tr('מנותקת') : this.liveLostAt ? tr('לא מעודכן') : ''}</span></button>`)}
        ${[...groups.entries()].map(([d, list]) => html`<div class="grp">${domains[d] ?? d} (${list.length})</div>
          ${list.map((a) => html`<button class="it ${this.selectedId === a.id ? 'on' : ''}" data-side-entity=${a.resource_id} @click=${() => this.jumpTo(a)}>
            <span class="dot" style="--dot:${dotOf(a)}"></span><span class="nm">${entityName(a)}</span><span class="st">${a.entity ? stateLabel(a.entity) : ''}</span></button>`)}`)}
        ${!cams.length && !ents.length ? html`<div class="grp">${tr('אין פריטים מוצבים על התוכנית הזו.')}</div>` : nothing}
      </div>
    </div>`;
  }

  /** The selection split the way the task card asks: watchable now, offline, and without live permission. */
  private pickSummary() {
    const picked = this.picked.map((id) => this.bundle?.anchors.find((a) => a.id === id)).filter((a): a is Anchor => !!a);
    const denied = picked.filter((a) => a.camera?.can_view_live === false).length;
    // CR-024: a camera of a disabled recorder counts as not watchable now (with the offline ones), never as watchable
    const online = picked.filter((a) => a.camera?.can_view_live !== false && a.camera?.recorder_enabled !== false && a.camera?.status === 'online').length;
    return { total: picked.length, online, offline: picked.length - online - denied, denied };
  }

  private pickDot(a: Anchor | undefined): string {
    if (!a?.camera) return 'var(--sw-text-3)';
    if (a.camera.can_view_live === false || a.camera.recorder_enabled === false) return 'var(--sw-text-3)';
    if (a.camera.status === 'online' && this.liveLostAt) return 'var(--sw-text-3)';
    return a.camera.status === 'online' ? 'var(--sw-success)' : 'var(--sw-danger)';
  }

  /** The cameras a saved view may hold: the picked ones the caller may watch live (and whose recorder is enabled), sixteen at most. */
  private saveableCameraIds(): string[] {
    const by = new Map((this.bundle?.anchors ?? []).map((a) => [a.id, a]));
    return this.picked.map((id) => by.get(id)).filter((a): a is Anchor => !!a && a.camera?.can_view_live !== false && a.camera?.recorder_enabled !== false).map((a) => a.resource_id).slice(0, 16);
  }

  private openSave() {
    const n = this.saveableCameraIds().length;
    if (!n) return;
    const cols = n <= 1 ? 1 : n <= 4 ? 2 : n <= 9 ? 3 : 4;
    const rows = Math.max(1, Math.min(4, Math.ceil(n / cols)));
    const floorName = this.floors.find((f) => f.id === this.floorId)?.name ?? this.bundle?.floorName ?? tr('מפה');
    this.savedView = null;
    this.saveView = { name: tr('{floorName} · {n} מצלמות', { floorName, n }), cols, rows, shared: false, canShare: false, busy: false, error: null };
    listViews().then((r) => { if (this.saveView) this.saveView = { ...this.saveView, canShare: r.can_share }; }).catch(() => undefined);
  }

  private async submitSave() {
    const s = this.saveView;
    if (!s || s.busy) return;
    if (!s.name.trim()) {
      this.saveView = { ...s, error: tr('לתצוגה צריך שם.') };
      return;
    }
    const cameras = this.saveableCameraIds();
    if (!cameras.length) {
      this.saveView = { ...s, error: tr('אין בבחירה מצלמה שמותר לך לצפות בה.') };
      return;
    }
    this.saveView = { ...s, busy: true, error: null };
    try {
      this.savedView = await createView({ name: s.name.trim(), cameras, cols: s.cols, rows: s.rows, shared: s.shared, kiosk: false });
      this.saveView = null;
    } catch (err) {
      this.saveView = { ...s, busy: false, error: describeError(err) };
    }
  }

  private renderSaveDialog() {
    const s = this.saveView;
    if (!s) return nothing;
    const cameras = this.saveableCameraIds();
    const { denied } = this.pickSummary();
    const over = Math.max(0, this.picked.length - denied - 16);
    const set = (patch: Partial<NonNullable<typeof s>>) => (this.saveView = { ...s, ...patch });
    return html`<sw-dialog open heading=${tr('שמירה כתצוגה')} subheading=${tr('{camerasCount} מצלמות מהמפה · התצוגה נפתחת בקיר החי או בקיוסק', { camerasCount: cameras.length })} data-save-view-dialog @close=${() => (this.saveView = null)}>
      <div class="saveform">
        <sw-field label=${tr('שם')}><input data-save-view-name .value=${s.name} maxlength="60" @input=${(ev: Event) => set({ name: (ev.target as HTMLInputElement).value })} @keydown=${(ev: KeyboardEvent) => ev.key === 'Enter' && this.submitSave()} /></sw-field>
        <div class="row">
          <sw-field label=${tr('עמודות (קיוסק)')}><select data-save-view-cols @change=${(ev: Event) => set({ cols: Number((ev.target as HTMLSelectElement).value) })}>${[1, 2, 3, 4].map((n) => html`<option value=${n} ?selected=${n === s.cols}>${n}</option>`)}</select></sw-field>
          <sw-field label=${tr('שורות (קיוסק)')}><select data-save-view-rows @change=${(ev: Event) => set({ rows: Number((ev.target as HTMLSelectElement).value) })}>${[1, 2, 3, 4].map((n) => html`<option value=${n} ?selected=${n === s.rows}>${n}</option>`)}</select></sw-field>
        </div>
        <sw-toggle ?checked=${s.shared} ?disabled=${!s.canShare} label=${s.canShare ? tr('משותפת לכל המשתמשים') : tr('משותפת (דורש הרשאת ניהול משתמשים)')} data-save-view-shared @change=${(ev: CustomEvent<{ checked: boolean }>) => set({ shared: ev.detail.checked })}></sw-toggle>
        ${denied ? html`<div class="note">${tr('{denied} מצלמות לא ייכללו בתצוגה: אין הרשאת צפייה חיה.', { denied })}</div>` : nothing}
        ${over ? html`<div class="note">${tr('תצוגה מכילה עד 16 מצלמות; {over} האחרונות שנבחרו לא ייכללו.', { over })}</div>` : nothing}
        <div class="note">${tr('הקיר פותח את המצלמות בפריסה אוטומטית; הקיוסק מציג {cols}×{rows} מצלמות בעמוד.', { cols: s.cols, rows: s.rows })}</div>
        ${s.error ? html`<div class="err" role="alert" data-save-view-error>${s.error}</div>` : nothing}
      </div>
      <div slot="footer"><sw-button variant="primary" ?disabled=${s.busy} data-save-view-submit @click=${() => this.submitSave()}>${s.busy ? tr('שומר…') : tr('שמור תצוגה')}</sw-button><sw-button variant="ghost" @click=${() => (this.saveView = null)}>${t('actions.cancel')}</sw-button></div>
    </sw-dialog>`;
  }

  private openWall() {
    const ids = this.pickedCameraIds();
    if (!ids.length) return;
    this.rememberView();
    navigate('/live/wall', { cameras: ids.join(','), from: 'map' });
  }

  private openSync() {
    const ids = this.pickedCameraIds();
    if (!ids.length) return;
    this.rememberView();
    navigate('/investigate/playback', { camera: ids[0], extra: ids.slice(1, 4).join(','), from: 'map' });
  }

  /** The suggestion chips of the pick bar (M043): one per adjacent camera, its relation as the chip's title. */
  private renderSuggestions() {
    const s = this.adjacentSuggestions;
    if (!s.length) return nothing;
    const b = this.bundle!;
    const name = (id: string) => { const a = b.anchors.find((x) => x.id === id); return a?.camera?.name ?? a?.label ?? a?.resource_id ?? id; };
    return html`<span class="suggest" data-pick-suggest>
      <span class="lbl"><sw-icon name="target" size=${12}></sw-icon>${tr('מוצע בסמוך')}</span>
      ${s.map((x) => html`<sw-chip icon="camera" dot=${this.pickDot(b.anchors.find((a) => a.id === x.id))} title=${`${ADJACENT_LABEL[x.relation]}${x.zoneName ? ` · ${x.zoneName}` : ''} · ${name(x.from)}`} data-pick-suggest-chip=${x.id} data-relation=${x.relation} @click=${() => this.togglePick(x.id)}>${name(x.id)}<small>${ADJACENT_LABEL[x.relation]}</small></sw-chip>`)}
      ${s.length > 1 ? html`<sw-chip data-pick-suggest-all @click=${() => this.addPicks(s.map((x) => x.id))}>${tr('הוסף הכל ({sCount})', { sCount: s.length })}</sw-chip>` : nothing}
    </span>`;
  }

  private renderPickbar() {
    const b = this.bundle;
    if (!b) return nothing;
    const cams = this.cameraAnchors();
    const anchorOf = (id: string) => b.anchors.find((x) => x.id === id);
    const name = (id: string) => { const a = anchorOf(id); return a?.camera?.name ?? a?.label ?? a?.resource_id ?? id; };
    const sum = this.pickSummary();
    const placed = b.anchors.filter((a) => a.resource_type === 'camera').length;
    const onFloor = this.floors.find((f) => f.id === this.floorId)?.cameraCount ?? placed;
    const unplaced = Math.max(0, onFloor - placed);
    const hint = sum.total
      ? tr('נבחרו {total} · {online} זמינות{v}{v2}{v3}', { total: sum.total, online: sum.online, v: sum.offline ? tr(' · {offline} לא מקוונות', { offline: sum.offline }) : '', v2: sum.denied ? tr(' · {denied} ללא הרשאה', { denied: sum.denied }) : '', v3: unplaced ? tr(' · {unplaced} מצלמות של הקומה אינן על המפה', { unplaced }) : '' })
      : tr('לחץ על מצלמות או גרור מלבן על המפה · לחיצה על חדר בוחרת את מצלמותיו · Shift+גרירה מזיזה את המפה · עד 4 לניגון מסונכרן{v}', { v: unplaced ? tr(' · {unplaced} מצלמות של הקומה אינן על המפה', { unplaced }) : '' });
    return html`<div class="pickbar" data-pickbar>
      <span class="hint" data-pick-hint>${hint}</span>
      ${this.picked.map((id) => { const a = anchorOf(id); const denied = a?.camera?.can_view_live === false; const recOff = a?.camera?.recorder_enabled === false; return html`<sw-chip selected icon="camera" dot=${this.pickDot(a)} title=${denied ? tr('אין הרשאת צפייה חיה') : recOff ? tr('ה־NVR מושבת') : a?.camera?.status === 'online' ? tr('מקוונת') : tr('לא מקוונת')} data-pick-chip=${denied ? 'denied' : recOff ? 'recorder-off' : a?.camera?.status ?? 'unknown'} @click=${() => this.togglePick(id)}>${name(id)}</sw-chip>`; })}
      <sw-chip data-pick-all @click=${() => (this.picked = cams.map((a) => a.id))}>${tr('בחר הכל ({camsCount})', { camsCount: cams.length })}</sw-chip>
      ${this.roomChips()}
      ${this.renderSuggestions()}
      <span class="grow"></span>
      <sw-button variant="primary" size="sm" icon="live" ?disabled=${!this.picked.length} data-pick-wall @click=${() => this.openWall()}>${tr('קיר חי ({pickedCount})', { pickedCount: this.picked.length })}</sw-button>
      <sw-button size="sm" icon="history" ?disabled=${!this.picked.length || this.picked.length > 4} data-pick-sync @click=${() => this.openSync()}>${tr('ניגון מסונכרן')}</sw-button>
      <sw-button size="sm" icon="layers" ?disabled=${!this.saveableCameraIds().length} data-pick-save @click=${() => this.openSave()}>${tr('שמור כתצוגה')}</sw-button>
      <sw-button variant="ghost" size="sm" @click=${() => (this.picked = [])}>${tr('נקה')}</sw-button>
      <sw-button variant="ghost" size="sm" icon="close" @click=${() => this.setMulti(false)}>${tr('סיום')}</sw-button>
      ${this.savedView ? html`<span class="saved" data-view-saved role="status">${tr('התצוגה „{name}” נשמרה ({camerasCount} מצלמות) ·', { name: this.savedView.name, camerasCount: this.savedView.cameras.length })} <a href="#/live/views" data-view-saved-open>${tr('תצוגות שמורות')}</a> · <a href=${wallHref(this.savedView)}>${tr('פתח בקיר')}</a></span>` : nothing}
    </div>`;
  }

  private onSelect(e: CustomEvent<MarkerSelectDetail>) {
    this.focusedObjectId = null;
    if (this.multi) {
      const a = e.detail.id ? this.bundle?.anchors.find((x) => x.id === e.detail.id) : null;
      if (a?.resource_type === 'camera') this.togglePick(a.id);
      return;
    }
    this.selectedZoneId = null;
    this.selectedId = e.detail.id;
    this.anchor = e.detail.id && e.detail.sx !== undefined && e.detail.sy !== undefined ? { x: e.detail.sx, y: e.detail.sy } : null;
  }

  private onViewChange() {
    if (this.multi) this.rememberView(); // M043: while picking, every pan / zoom is the place Back returns to
    if (!this.selectedId || !this.canvas || this.shows3d) return; // under the 3D the card is a drawer
    const m = this.markers.find((x) => x.id === this.selectedId);
    if (!m) return;
    const p = this.canvas.toScreen(m.x, m.y);
    this.anchor = { x: p.x, y: p.y };
  }

  private close() {
    this.selectedId = null;
    this.anchor = null;
  }

  private entityTone(e: HaEntity | null | undefined): StateKind {
    if (!e) return 'unknown';
    return entityTone({ ...e, fresh: e.fresh && this.liveValues });
  }

  // ---- HA actions (through the bridge integration, in the user's own HA identity) ----

  /** Values typed for actions with arguments (T040), keyed by entity + action + argument (SCR-17, map-action-args.ts); defaults come from
   * the entity's attributes; cleared when the selection changes. */
  @state() private actionArgs: Record<string, string> = {};

  private argDefault(e: HaEntity, arg: HaActionArgSpec): string {
    const at = e.attributes as Record<string, unknown>;
    if (arg.name === 'hvac_mode') return String((at.hvac_mode as string) ?? e.state ?? arg.choices?.[0] ?? '');
    if (arg.name === 'temperature') return String((at.temperature as number) ?? 21);
    if (arg.name === 'volume_level') return String(Math.round(((at.volume_level as number) ?? 0.5) * 100));
    if (arg.name === 'value') return String(e.state ?? at.min ?? 0);
    if (arg.name === 'option') return String(e.state ?? (at.options as string[] | undefined)?.[0] ?? '');
    if (arg.name === 'brightness_pct') return String(typeof at.brightness === 'number' ? Math.round((at.brightness / 255) * 100) : 100);
    if (arg.name === 'percentage') return String((at.percentage as number) ?? 100);
    return String(arg.choices?.[0] ?? arg.min ?? '');
  }

  /** The argument values to send (SCR-17): this entity's typed values, a required argument's default, never an untyped optional one (a
   * light turned on keeps its own level). Numbers as numbers (volume back to a fraction), enums / text as typed. */
  private argsFor(e: HaEntity, spec: HaActionSpec): Record<string, unknown> {
    return argsToSend(e.entity_id, spec, this.actionArgs, (a) => this.argDefault(e, a));
  }

  private argChoices(e: HaEntity, arg: HaActionArgSpec): string[] {
    const at = e.attributes as Record<string, unknown>;
    if (arg.name === 'hvac_mode' && Array.isArray(at.hvac_modes)) return (at.hvac_modes as string[]).filter((m) => arg.choices?.includes(m));
    if (arg.name === 'option' && Array.isArray(at.options)) return at.options as string[];
    return arg.choices ?? [];
  }

  private renderArg(e: HaEntity, spec: HaActionSpec, arg: HaActionArgSpec) {
    const key = `${spec.id}:${arg.name}`;
    const own = argKey(e.entity_id, spec.id, arg.name); // SCR-17: the value belongs to this entity only
    const value = this.actionArgs[own] ?? this.argDefault(e, arg);
    const set = (v: string) => (this.actionArgs = { ...this.actionArgs, [own]: v });
    const at = e.attributes as Record<string, unknown>;
    const choices = this.argChoices(e, arg);
    if (choices.length) return html`<select class="arg" data-action-arg=${key} aria-label=${arg.name} @change=${(ev: Event) => set((ev.target as HTMLSelectElement).value)}>${choices.map((c) => html`<option value=${c} ?selected=${c === value}>${ARG_CHOICE_HE[c] ?? c}</option>`)}</select>`;
    if (arg.type === 'int' || arg.type === 'float') {
      const min = arg.name === 'volume_level' ? 0 : arg.name === 'value' ? ((at.min as number) ?? arg.min) : arg.name === 'temperature' ? ((at.min_temp as number) ?? 5) : arg.min;
      const max = arg.name === 'volume_level' ? 100 : arg.name === 'value' ? ((at.max as number) ?? arg.max) : arg.name === 'temperature' ? ((at.max_temp as number) ?? 35) : arg.max;
      const step = arg.name === 'value' ? ((at.step as number) ?? 1) : arg.name === 'temperature' ? ((at.target_temp_step as number) || 1) : 1;
      const unit = arg.name === 'volume_level' || arg.name === 'brightness_pct' || arg.name === 'percentage' ? '%' : arg.name === 'temperature' ? '°' : '';
      return html`<span class="argwrap"><input class="arg" type="number" data-action-arg=${key} aria-label=${arg.name} .value=${value} min=${String(min ?? '')} max=${String(max ?? '')} step=${String(step)} data-ltr @change=${(ev: Event) => set((ev.target as HTMLInputElement).value)} />${unit ? html`<span class="unit">${unit}</span>` : nothing}</span>`;
    }
    return html`<input class="arg" type="text" data-action-arg=${key} aria-label=${arg.name} .value=${value} maxlength=${String(arg.max_len ?? 80)} @change=${(ev: Event) => set((ev.target as HTMLInputElement).value)} />`;
  }

  private readonly taps = new TapOnce();

  private trigger(entityId: string, spec: HaActionSpec) {
    if (spec.sensitive) {
      this.confirmSpec = { entityId, spec };
      return;
    }
    if (!spec.argument_specs?.length && this.taps.again(`${entityId}|${spec.id}`)) return;
    void this.send(entityId, spec, false);
  }

  /** Resolves 'failed' when the command was refused or failed (SCR-52: the room card's "all off" counts them); FIX-MH3-2571 (FE3-09):
   * 'unknown' when it got no answer (a dropped connection, a time-out, a 504 `action_outcome_unknown`) - never counted as failed. */
  private async send(entityId: string, spec: HaActionSpec, confirmed: boolean): Promise<'done' | 'failed' | 'unknown'> {
    this.confirmSpec = null;
    let last: HaActionRecord | null = null;
    this.action = { entityId, spec, record: null, error: '', busy: true };
    try {
      const ent = this.bundle?.anchors.find((a) => a.resource_type === 'ha_entity' && a.resource_id === entityId)?.entity;
      const r = await runAction(entityId, spec.id, ent ? this.argsFor(ent, spec) : {}, confirmed, '', ent?.wiskey_door === true);
      const door = doorOfRecord(spec.id, r); // DOOR-RESULT-2630: a WisKey door - worded by its release, never "confirmed · the state updated"
      this.action = { entityId, spec, record: r, error: '', busy: r.status === 'pending', ...(door ? { door } : {}) };
      last = r;
      if (r.status === 'pending') {
        const token = this.action;
        await awaitAction(r.id, (a) => {
          last = a;
          if (this.action === token || this.action?.record?.id === a.id) this.action = { entityId, spec, record: a, error: '', busy: a.status === 'pending' };
        }, undefined, entityId); // LAT1: the entity's push wakes the next look (no fixed 1.5 s wait)
      }
      return bulkItemFailed('', (last as HaActionRecord | null)?.status) ? 'failed' : 'done';
    } catch (err) {
      const msg = err instanceof ApiError && err.code === 'bridge_not_paired' ? tr('הגשר אינו מצומד. התקנה וצימוד: הגדרות → כללי.') : describeError(err);
      this.action = { entityId, spec, record: null, error: answerLost(err) ? dwt('emUnknown') : msg, busy: false, ...(spec.id === 'lock.unlock' ? { door: doorFailure(err, 'tile') } : {}) }; // DOOR-RESULT-2630
      return bulkThrownOutcome(physicalOutcome(err));
    }
  }

  private apiEntityBody(a: Anchor, floorName: string) {
    const e = a.entity;
    if (!e) return html`<div class="note">${tr('התקן ·')} <span class="ltr">${a.resource_id}</span> ${tr('— לא נמצא בקטלוג המסונכרן (ייתכן שהוסר).')}</div>`;
    const tone = this.entityTone(e);
    const act = this.action?.entityId === e.entity_id ? this.action : null;
    const fresh = e.fresh && this.liveValues;
    const renaming = this.renaming?.id === a.id ? this.renaming : null;
    return html`
      <div class="ecard" data-entity-card>
        <div class="estate ${tone}"><sw-badge kind=${tone} label=${stateLabel(e)}></sw-badge><span class="esub">${domainLabel(e.domain)}${e.area_name ? ` · ${e.area_name}` : ''} · ${floorName}</span>${deviceTicketsOn() ? html`<ticket-count-chip entity-id=${e.entity_id}></ticket-count-chip>` : nothing}</div>
        ${a.label && e.name && a.label !== e.name ? html`<div class="note">${tr('שם מקורי: {name}', { name: e.name })}</div>` : nothing}
        ${this.notice ? html`<div class="note" data-notice role="status">${this.notice}</div>` : nothing}
        ${renaming
          ? html`<div class="rename" data-rename-form><input .value=${renaming.value} placeholder=${e.name ?? a.resource_id} aria-label=${tr('שם במפה')} @input=${(ev: Event) => (this.renaming = { id: a.id, value: (ev.target as HTMLInputElement).value })} @keydown=${(ev: KeyboardEvent) => { if (ev.key === 'Enter') void this.saveRename(a); if (ev.key === 'Escape') this.renaming = null; }} />
              <sw-button size="sm" variant="primary" icon="check" data-rename-save ?disabled=${renaming.busy} @click=${() => this.saveRename(a)}>${tr('שמור')}</sw-button>
              <sw-button size="sm" variant="ghost" @click=${() => (this.renaming = null)}>${tr('ביטול')}</sw-button></div>`
          : nothing}
        ${this.entityActions(a)}
        <details class="more"><summary>${tr('פרטים')}</summary>
          <dl class="meta">
            <dt>${t('entity.lastChanged')}</dt><dd>${fmtTime(e.last_changed)}</dd>
            <dt>${tr('נראה לאחרונה')}</dt><dd>${fmtTime(e.state_seen_at)}</dd>
            <dt>ID</dt><dd><span class="ltr">${e.entity_id}</span></dd>
          </dl>
          ${deviceTicketsOn() ? html`<sw-button size="sm" variant="ghost" icon="list" data-map-tickets @click=${(ev: Event) => openDeviceTickets(e.entity_id, entityName(a), stateLabel(e), ev.currentTarget as HTMLElement)}>${dt('mapAction')}</sw-button>` : nothing}
        </details>
      </div>
      ${!fresh ? html`<div class="warn">${e.state === 'unavailable' ? tr('ההתקן אינו זמין.') : tr('הסנכרון מול תשתית המערכת מנותק — המצב עלול להיות מיושן.')}</div>` : nothing}
      ${e.actions === undefined ? html`<div class="note">${t('entity.noControl')}</div>` : e.actions.length === 0 ? html`<div class="note">${tr('קריאה בלבד — אין פעולות מותרות ל־{domainLabel}.', { domainLabel: domainLabel(e.domain) })}</div>` : nothing}
      ${this.grantNote(e.actions)}
      ${act?.door
        ? html`<div class=${act.door.tone === 'err' ? 'warn' : act.door.tone === 'warn' ? 'unk' : 'note'} role="status" data-door-outcome=${act.door.outcome}>${act.spec.label}: ${act.door.text}</div>`
        : act
        ? html`<div class=${act.error || act.record?.status === 'failed' || act.record?.status === 'denied' ? 'warn' : 'note'}>${act.spec.label}: ${act.error ? act.error : act.record ? `${ACTION_STATUS_LABEL[act.record.status]}${act.record.error ? ` — ${ACTION_ERROR_LABEL[act.record.error] ?? act.record.error}` : ''}` : tr('שולח…')}</div>`
        : nothing}
    `;
  }

  /** Rename from the card (R3): the manual name lives on the anchor (`label`) and needs placement.edit. */
  @state() private renaming: { id: string; value: string; busy?: boolean } | null = null;
  @state() private notice = '';
  /** CR-LIVEEVENT100 (T4): "פתח אירוע חי כאן" on a camera / device card - a manual incident at that marker (events.ack on its floor). */
  @state() private incidentBusy = false;
  private async openIncidentHere(anchorId: string) {
    this.incidentBusy = true;
    try {
      const r = await openIncident({ anchor_id: anchorId });
      navigate(`/investigate/incidents/${encodeURIComponent(r.incident.id)}`);
    } catch (err) {
      this.notice = describeError(err);
    } finally {
      this.incidentBusy = false;
    }
  }
  /** CR-006 2a: the control-image export (the 3D tool row's button) is running / what it reported. */
  @state() private skinBusy = false;
  @state() private skinNote = '';
  /** CR-029 S3: the live 3D ladder is exhausted on this device (the element's `stills-fallback`): a level with stills shows them. */
  @state() private stillsFallback = false;
  /** CR-029 S3: the editor's "prepare stills and lighting" run (progress / result line). */
  @state() private bakeBusy = false;
  @state() private bakeNote = '';
  /** CR-029 S0 / S3: the person's effective look dials (wall display live / stills, style). */
  @state() private viewDials: PlanViewDials = DEFAULT_VIEW;
  /** CR-029 S2: the site the stills' time band follows (the home's location, an override or the fallback). */
  private stillsSite: ResolvedSite = resolveSite(null);

  private async saveRename(a: Anchor) {
    const r = this.renaming;
    if (!r || r.id !== a.id || r.busy) return;
    this.renaming = { ...r, busy: true };
    try {
      const saved = await updateAnchor(a.id, { revision: a.revision, label: r.value.trim() || null }, a.shared ? this.bundle?.floorId : undefined);
      if (this.bundle) this.bundle = { ...this.bundle, anchors: this.bundle.anchors.map((x) => (x.id === a.id ? { ...x, label: saved.label, revision: saved.revision } : x)) };
      this.renaming = null;
      this.notice = saved.label ? tr('השם „{label}“ נשמר', { label: saved.label }) : tr('חזרה לשם המקורי');
    } catch (err) {
      this.notice = describeError(err);
      this.renaming = { ...r, busy: false };
    }
  }

  /** UNLOCK-REASON-2370: the note under a dimmed action - for the open action of a lock, WHY it is dimmed (door not mapped, no door permission,
   * floor-scoped grant, alarm-managed), with the door-map link for a system administrator; other dimmed actions keep the generic sentence. */
  private grantNote(actions: HaActionSpec[] | undefined) {
    const n = mapCardGrantNote(actions, can('system.configure'));
    if (!n) return nothing;
    return html`<div class="note" data-grant-note data-grant-reason=${actions?.find((s) => s.id === 'lock.unlock')?.reason ?? ''}>${n.text}${n.link ? html` <a data-grant-note-link href=${n.link.href}>${n.link.label}</a>` : nothing}</div>`;
  }

  /** The actions as big buttons inside the card (R3) - the footer keeps only edit / rename. */
  private entityActions(a: Anchor) {
    const e = a.entity;
    // CR-010 review B1 / M1: the alarm panel and a zone's bypass control are operated only from the alarm screen. SCOPE-LISTS-2820: whoever
    // may only see the alarm gets its state here, without a way there
    if (e?.alarm_managed && !ALARM_OPERATE.some(canAnywhere)) return nothing;
    if (e?.alarm_managed) return html`<div class="eactions" data-entity-actions data-alarm-managed><sw-button block variant="primary" icon="shield" @click=${() => (window.location.hash = e.domain === 'alarm_control_panel' ? `#/security/alarm?panel=${encodeURIComponent(e.entity_id)}` : '#/security/alarm')}>${tr('נשלט ממסך האזעקה · לאזעקה')}</sw-button></div>`;
    const specs = e?.actions ?? [];
    if (!specs.length) return nothing;
    return html`<div class="eactions" data-entity-actions>${this.entityFooter(a)}</div>`;
  }

  private entityFooter(a: Anchor) {
    const e = a.entity;
    const busy = Boolean(this.action && e && this.action.entityId === e.entity_id && this.action.busy);
    const specs = e?.actions ?? [];
    return html`${specs.map((s) => html`<span class="actrow" data-action-row=${s.id}>${e && s.argument_specs?.length ? s.argument_specs.map((a) => this.renderArg(e, s, a)) : nothing}<sw-button block variant=${s.risk === 'sensitive' ? 'danger' : s.sensitive ? 'danger' : 'primary'} ?disabled=${busy || this.screenState === 'stale' || e?.state === 'unavailable' || s.granted === false} title=${s.granted === false ? dimmedActionTitle(s, can('system.configure')) : s.risk_label ? tr('פעולה {risk_label}', { risk_label: s.risk_label }) : ''} data-action=${s.id} data-risk=${s.risk ?? (s.sensitive ? 'attention' : 'routine')} data-granted=${s.granted === false ? 'no' : 'yes'} @click=${() => e && this.trigger(e.entity_id, s)}>${s.label}</sw-button></span>`)}`;
  }

  private renderConfirm() {
    const c = this.confirmSpec;
    if (!c) return nothing;
    const ent = this.bundle?.anchors.find((a) => a.resource_type === 'ha_entity' && a.resource_id === c.entityId)?.entity;
    return html`<sw-dialog open heading=${t('entity.confirm')} subheading=${ent?.name ?? c.entityId} @close=${() => (this.confirmSpec = null)}>
      <div style="font-size:var(--sw-fs-sm);line-height:1.5">${tr('הפעולה')} <strong>${c.spec.label}</strong> ${tr('על')} <span class="ltr">${c.entityId}</span> ${tr('היא פעולה {v}{v2}. היא תבוצע בזהות שלך ותירשם באודיט.', { v: c.spec.risk_label ?? tr('רגישה'), v2: c.spec.risk === 'sensitive' ? tr(' (הרשאה נפרדת)') : '' })}</div>
      <!-- PHYSICAL-CONFIRM-2540 (review SCR-16): cancel first and focused (as the tiles panel's unlock dialog) - a stray or held Enter /
           Space on the danger button no longer sends the unlock with its confirmation grant -->
      <div slot="footer"><sw-button variant="ghost" autofocus data-action-confirm-cancel @click=${() => (this.confirmSpec = null)}>${t('actions.cancel')}</sw-button><sw-button variant="danger" data-action-confirm-run @click=${() => this.send(c.entityId, c.spec, true)}>${c.spec.label}</sw-button></div>
    </sw-dialog>`;
  }

  // ---- demo card bodies (fixtures) ----

  private demoCameraBody(cam: DemoCamera, floorName: string) {
    const reason = cam.state === 'offline' ? t('camera.offlineReason') : cam.state === 'forbidden' ? t('camera.forbiddenReason') : cam.state === 'stale' ? t('camera.staleReason') : '';
    const canView = cam.state === 'live' || cam.state === 'stale';
    return html`
      ${canView
        ? html`<sw-camera-tile name="" state=${cam.state} scene=${demoScene[cam.id] ?? 'lobby'} @click=${() => navigate(`/live/cameras/${cam.id}`)}></sw-camera-tile>`
        : html`<div class="off"><div><sw-icon name=${cam.state === 'forbidden' ? 'lock' : 'offline'} size=${22}></sw-icon><div>${reason}</div></div></div>`}
      <div class="statusrow"><sw-badge kind=${cam.state}></sw-badge><span>${floorName} · ${cam.source}</span></div>
      ${reason && canView ? html`<div class="warn">${reason}</div>` : nothing}
    `;
  }

  private demoEntityBody(ent: DemoEntity) {
    const stale = this.screenState === 'stale';
    const kind: StateKind = stale ? 'stale' : ent.state === 'on' || ent.state === 'unlocked' ? 'live' : 'neutral';
    return html`
      <dl class="meta">
        <dt>${t('entity.state')}</dt><dd><sw-badge kind=${kind} label=${t(ent.stateLabelKey)}></sw-badge></dd>
        <dt>${t('entity.lastChanged')}</dt><dd>${ent.lastChanged}</dd>
        <dt>ID</dt><dd><span class="ltr">${ent.id}</span></dd>
      </dl>
      ${stale ? html`<div class="warn">${t('states.staleHint')}</div>` : nothing}
      ${!ent.controllable ? html`<div class="note">${t('entity.noControl')}</div>` : nothing}
    `;
  }

  // ---- API card body ----

  private apiCameraBody(a: Anchor, floorName: string) {
    const cam = a.camera;
    const st = this.cameraTone(a);
    const scene = SCENES[((cam?.channel ?? 1) - 1) % SCENES.length];
    const canLive = cameraState(a) === 'live' && !!cam && cam.can_view_live !== false && cam.live_kind !== 'still'; // NN5-F1B: a Frigate camera without a restream is a refreshing still
    const recorderOff = cam?.recorder_enabled === false; // CR-024: its recorder is disabled - no picture at all
    const zone = this.zoneOf(a);
    const standalone = this.standaloneIds.has(a.resource_id) || isStandaloneRow(cam); // EVIDENCE-CAMERAS-2412: no NVR words for it
    const where = zone ? `${floorName} / ${zone}` : standalone ? floorName : tr('{floorName} · ערוץ {v}', { floorName, v: cam?.channel ?? '?' });
    return html`
      ${recorderOff
        ? html`<div class="off" data-recorder-off><div><sw-icon name="offline" size=${22}></sw-icon><div>${tr('ה־NVR של המצלמה מושבת')}</div></div></div>`
        : st === 'offline'
        ? html`<div class="off"><div><sw-icon name="offline" size=${22}></sw-icon><div>${standalone ? STANDALONE_OFFLINE_TILE : t('camera.offlineReason')}</div></div></div>`
        : html`<sw-camera-tile name="" state=${st === 'live' ? 'live' : 'unknown'} scene=${scene} poster=${cam ? snapshotUrl(cam.id, cam.live_kind === 'still' ? undefined : Date.now()) : ''} .stillRefresh=${cam?.live_kind === 'still' && st === 'live' ? cam.still_refresh_s ?? 10 : 0} ?live=${canLive && !!this.liveTransport} .cameraId=${canLive ? cam.id : ''} transport=${this.liveTransport ?? 'auto'} data-live=${canLive ? '1' : '0'} @click=${() => cam && canOpen('#/live/cameras/c') && navigate(`/live/cameras/${cam.id}`)}></sw-camera-tile>`}
      <div class="statusrow"><sw-badge kind=${st}></sw-badge><span data-where>${where}</span></div>
      <dl class="meta">
        ${standalone
          ? html`<dt>${tr('מקור')}</dt><dd data-standalone-source>${STANDALONE_LABEL}</dd>`
          : html`<dt>${tr('שם ב־NVR')}</dt><dd>${cam?.name_source || '—'}${cam ? html` · <span class="ltr">ch ${cam.channel}</span>` : nothing}</dd>`}
        <dt>${tr('נראתה לאחרונה')}</dt><dd>${cam?.last_seen_at ? cam.last_seen_at.replace('T', ' ').replace('Z', ' UTC') : tr('לא נבדק')}</dd>
      </dl>
      ${this.notice ? html`<div class="note" data-notice role="status">${this.notice}</div>` : nothing}
      ${recorderOff ? nothing : html`<div class="note">${canLive ? tr('הזרם נפתח לכרטיס הזה בלבד ונסגר איתו; "צפייה מלאה" פותחת את המצלמה במסך מלא.') : st === 'offline' ? (standalone ? standaloneMapNote('offline') : tr('המצלמה מנותקת לפי ה־NVR.')) : standalone ? standaloneMapNote('still') : tr('תמונה: צילום מה־NVR (מתרענן).')}</div>`}
    `;
  }

  private renderCard() {
    const b = this.bundle;
    if (!this.selectedId || !b) return nothing;
    let heading = '';
    let sub = '';
    let body: unknown = nothing;
    let footer: unknown = nothing;
    if (b.source === 'demo') {
      const cam = demoCameras.find((c) => c.id === this.selectedId);
      const ent = cam ? undefined : demoEntities.find((e) => e.id === this.selectedId);
      if (!cam && !ent) return nothing;
      heading = cam ? cam.name : ent!.name;
      sub = cam ? `${b.floorName} · ${cam.source}` : `${b.floorName} · ${t(ent!.domain === 'lock' ? 'entity.door' : ent!.domain === 'light' ? 'entity.light' : 'entity.sensor')}`;
      body = cam ? this.demoCameraBody(cam, b.floorName) : this.demoEntityBody(ent!);
      const canView = cam ? cam.state === 'live' || cam.state === 'stale' : false;
      footer = cam
        ? html`<sw-button variant="primary" size="sm" icon="expand" ?disabled=${!canView} @click=${() => navigate(`/live/cameras/${cam.id}`)}>${tr('צפייה חיה')}</sw-button>
            ${canOpen(PLAYBACK) ? html`<sw-button size="sm" icon="history" ?disabled=${cam.state === 'forbidden'} @click=${() => navigate('/investigate/playback')}>${t('camera.recordings')}</sw-button>` : nothing}
            <sw-button variant="ghost" size="sm" iconOnly icon="pin" label=${this.pinned ? t('camera.unpin') : t('camera.pin')} @click=${() => (this.pinned = !this.pinned)}></sw-button>`
        : html`<sw-button variant="primary" size="sm" ?disabled=${!ent!.controllable || this.screenState === 'stale'}>${t('entity.control')}</sw-button><sw-button variant="ghost" size="sm">${t('entity.openInHa')}</sw-button>`;
    } else {
      const a = b.anchors.find((x) => x.id === this.selectedId);
      if (!a) return nothing;
      heading = entityName(a);
      sub = `${b.buildingName} · ${b.floorName}`;
      body = a.resource_type === 'camera' ? this.apiCameraBody(a, b.floorName) : this.apiEntityBody(a, b.floorName);
      footer = html`${a.resource_type === 'camera'
          ? html`${canOpen('#/live/cameras/c') ? html`<sw-button variant="primary" size="sm" icon="expand" ?disabled=${cameraState(a) === 'offline' || a.camera?.recorder_enabled === false} @click=${() => a.camera && navigate(`/live/cameras/${a.camera.id}`)}>${tr('צפייה מלאה')}</sw-button>` : nothing}
            ${this.standaloneIds.has(a.resource_id) || isStandaloneRow(a.camera) || !canOpen(PLAYBACK) ? nothing /* NVRLESS-CAMERAS-2411: no recordings for a camera without a recorder */ : html`<sw-button size="sm" icon="history" ?disabled=${!a.camera || a.camera.recorder_enabled === false} @click=${() => a.camera && navigate('/investigate/playback', { camera: a.camera.id })}>${t('camera.recordings')}</sw-button>`}`
          : nothing}
        ${mapTicketsOn() ? html`<sw-button variant="ghost" size="sm" icon="plus" data-map-ticket @click=${() => (this.ticketFor = { pick: { element: { floor_id: a.floor_id || b.floorId, kind: 'anchor', id: a.id } }, name: entityName(a), floorName: b.floorName, entityId: a.resource_type === 'ha_entity' ? a.resource_id : undefined })}>${mapCreateLabel()}</sw-button>` : nothing}
        ${mayOpenHere(incidentsModuleOn()) ? html`<sw-button variant="ghost" size="sm" icon="warning" data-map-incident ?disabled=${this.incidentBusy} @click=${() => void this.openIncidentHere(a.id)}>${incText('openHere')}</sw-button>` : nothing}
        ${a.resource_type === 'ha_entity' && b.permissions.edit && a.entity ? html`<sw-button variant="ghost" size="sm" icon="edit" data-rename @click=${() => (this.renaming = { id: a.id, value: a.label ?? '' })}>${tr('שנה שם')}</sw-button>` : nothing}
        ${b.permissions.edit && !this.phone.restricted('structure') ? html`<sw-button variant="ghost" size="sm" icon="edit" @click=${() => navigate(`/explore/floors/${b.floorId}/edit`)}>${tr('עריכה')}</sw-button>` : nothing}`;
    }
    if (this.narrow || !this.anchor || this.shows3d) { // over the 3D a 2D pin position means nothing: always the drawer
      return html`<sw-drawer open heading=${heading} subheading=${sub} @close=${this.close}>${body}<div slot="footer">${footer}</div></sw-drawer>`;
    }
    const w = this.stage?.clientWidth ?? 0;
    const h = this.stage?.clientHeight ?? 0;
    return html`<sw-popover heading=${heading} .x=${this.anchor.x} .y=${this.anchor.y} .stageWidth=${w} .stageHeight=${h} @close=${this.close}>${body}<div slot="footer">${footer}</div></sw-popover>`;
  }

  /** CR-009 (owner 2026-09-30): a selected shared space shows its members - read-only unless the reader holds the
   * share rights; each member only as far as the reader may see it (the server filters). */
  /** A room tap (2D or 3D): multi-select picks it; hosted (embedded) it reports the linked area; else it toggles the selection. */
  private onZoneSelect(id: string) {
    if (this.multi) {
      this.pickZone(id);
      return;
    }
    const z = this.bundle?.zones.find((x) => x.id === id);
    if (this.embedded && z) {
      this.selectedZoneId = id;
      this.close();
      const c = polygonCentroid(z.polygon);
      const at = this.canvas?.toScreen(c.x, c.y) ?? { x: 0, y: 0 };
      this.dispatchEvent(new CustomEvent('area-open', { detail: { zone_id: id, zone_name: z.name, area_id: z.area_id ?? null, x: at.x, y: at.y }, bubbles: true, composed: true }));
      return;
    }
    this.selectedZoneId = this.selectedZoneId === id ? null : id;
    this.close();
  }

  /** K88 / PLAN3D-R28-UI-2433 (round 28, room.html): the selected room's card - the whole room: camera, lights, climate, doors /
   * windows / shutters, and the way to its area (map/sw-room-card.ts). */
  private renderRoomCard() {
    const b = this.bundle;
    if (!b || b.source !== 'api' || !this.selectedZoneId || this.multi || this.embedded) return nothing;
    const z = b.zones.find((x) => x.id === this.selectedZoneId);
    if (!z || z.shared) return nothing; // a shared room shows its members card instead
    const camera = this.r28?.['map.room_card_camera'];
    return html`<sw-room-card data-room-card data-zone-id=${z.id} .model=${this.roomCardModel(z, b)} .bulkResult=${this.bulkResult} .bulkBusy=${this.bulkBusy} place=${this.roomCardPlace()} camera=${camera === 'snapshot' || camera === 'none' ? camera : 'live'}
      @room-card-action=${(e: CustomEvent<RoomCardActionDetail>) => this.onRoomAction(e.detail)} @room-card-bulk=${(e: CustomEvent<RoomCardBulkDetail>) => this.onRoomBulk(e.detail)}
      @room-card-close=${() => (this.selectedZoneId = null)} @room-card-camera=${(e: CustomEvent<{ id: string }>) => navigate(`/live/cameras/${e.detail.id}`)}
      @room-card-recordings=${(e: CustomEvent<{ id: string }>) => navigate('/investigate/playback', { camera: e.detail.id, from: 'map' })}></sw-room-card>`;
  }

  /** K88 3D round 2: the building's floors beside the 3D view with state dots (lit · presence · open); a tap switches
   * the floor and keeps the 3D view. The other floors' bundles load lazily, once per 3D opening. It replaces the 2D quick
   * floor buttons (`.floorbtns`), which are not rendered while the 3D is on screen: both stand in the same corner, and
   * the buttons under the strip's card showed through as a second, smaller set while that card was translucent (owner report
   * 2026-10-11). The card is the opaque menu surface since 2026-10-13 (every HUD panel over the plan is - styles/menu-surface.ts), so
   * nothing under it can show through; the two switchers are still never rendered together (evidence-floorstrip.spec.ts). */
  private renderFloorStrip() {
    const floors = this.buildingFloors;
    if (this.bundle?.source !== 'api' || floors.length < 2) return nothing;
    return html`<div class="floorstrip" role="group" aria-label=${tr('קומות')} data-floor-strip>
      ${floors.map((f) => {
        const dots = f.id === this.floorId ? this.floorDots(this.bundle) : this.floorDots(this.otherBundles[f.id] ?? null);
        return html`<button class=${f.id === this.floorId ? 'on' : ''} data-strip-floor=${f.id} aria-pressed=${f.id === this.floorId} title=${f.name} ?disabled=${!f.hasPlan}
          @click=${() => { if (f.id !== this.floorId) { try { sessionStorage.setItem('sw.map.keep3d', f.id); } catch { /* session storage blocked: opens in 2D */ } navigate(`/explore/floors/${f.id}`); } }}>
          <span class="fs-short">${f.short}</span>
          <span class="fs-name">${bidi(f.name)}</span>
          <span class="fs-dots" aria-hidden="true">
            ${dots.lit ? html`<i class="lit"></i>` : nothing}${dots.presence ? html`<i class="presence"></i>` : nothing}${dots.open ? html`<i class="open"></i>` : nothing}
          </span>
        </button>`;
      })}
    </div>`;
  }

  /** The strip's dots for one floor, from its anchors' entity states (no structure needed): any light on, any presence
   * sensor on, any door / window / lock open. */
  private floorDots(b: MapBundle | null): { lit: boolean; presence: boolean; open: boolean } {
    const out = { lit: false, presence: false, open: false };
    if (!b || b.source !== 'api' || this.states3dStale) return out;
    for (const a of b.anchors) {
      if (a.resource_type !== 'ha_entity' || !a.entity || !a.entity.fresh) continue;
      const e = { id: a.resource_id, domain: a.entity.domain ?? a.resource_id.split('.')[0] ?? '', device_class: a.entity.device_class ?? null, layer_id: a.layer_id };
      const on = a.entity.state === 'on' || a.entity.state === 'open' || a.entity.state === 'unlocked';
      if (!on) continue;
      if (isLightEntity(e)) out.lit = true;
      else if (isPresenceEntity(e)) out.presence = true;
      else if (isOpeningEntity(e)) out.open = true;
    }
    return out;
  }

  private otherBundlesFor = '';

  /** The floor strip's one-shot "stay in 3D" flag for the floor it navigated to (session storage; read once). */
  private keep3d(): boolean {
    try {
      const v = sessionStorage.getItem('sw.map.keep3d');
      if (v !== this.floorId) return false;
      sessionStorage.removeItem('sw.map.keep3d');
      return true;
    } catch {
      return false;
    }
  }

  /** Load the other floors' bundles for the strip (once per floor set; a failure leaves that floor without dots). */
  private loadOtherBundles(): void {
    const floors = this.buildingFloors.filter((f) => f.id !== this.floorId && f.hasPlan);
    const key = `${this.floorId}:${floors.map((f) => f.id).join(',')}`;
    if (this.otherBundlesFor === key || this.bundle?.source !== 'api') return;
    this.otherBundlesFor = key;
    for (const f of floors) {
      if (f.id in this.otherBundles) continue;
      loadMap(f.id).then((m) => { this.otherBundles = { ...this.otherBundles, [f.id]: m }; }, () => { this.otherBundles = { ...this.otherBundles, [f.id]: null }; });
    }
  }

  private renderSharedMembers() {
    const b = this.bundle;
    if (!b || b.source !== 'api' || !this.selectedZoneId) return nothing;
    const z = b.zones.find((x) => x.id === this.selectedZoneId);
    const s = z?.shared;
    if (!z || !s) return nothing;
    return html`<div class="shared-members" data-shared-members>
      <div class="sm-head"><strong>${z.name}</strong><span>${sharedChip(s) ?? ''}</span></div>
      <sw-share-members .zoneId=${s.zone_id} @members-changed=${() => void this.load()}></sw-share-members>
    </div>`;
  }

  private renderPanel() {
    const counts = this.layerCounts();
    const rows: { id: Layer; label: string; count: string }[] = [
      { id: 'cameras', label: t('floor.cameras'), count: tr('{cameras} ממוקמות', { cameras: counts.cameras }) },
      { id: 'doors', label: tr('דלתות ואינטרקום'), count: tr('{doors} ישויות', { doors: counts.doors }) },
      { id: 'lights', label: t('floor.lights'), count: tr('{lights} ישויות', { lights: counts.lights }) },
      { id: 'sensors', label: tr('אבטחה וחיישנים'), count: tr('{sensors} ישויות', { sensors: counts.sensors }) },
      { id: 'zones', label: tr('שמות חדרים'), count: counts.zones ? tr('{zones} אזורים · תוויות לפי רמת זום', { zones: counts.zones }) : tr('אין חדרים מוגדרים') },
      ...(this.bundle?.floorImages ? [{ id: 'photo' as Layer, label: tr('תמונת הקומה'), count: this.bundle.floorImages.on ? tr('כבוי ודלוק') : tr('תמונה אחת') }] : []),
      { id: 'structure', label: tr('מבנה'), count: this.geometry ? tr('{wallsCount} קירות · {openingsCount} פתחים', { wallsCount: this.geometry.walls.length, openingsCount: this.geometry.openings.length }) : tr('לא שורטט מבנה') },
      { id: 'objects', label: tr('עצמים'), count: this.geometry ? tr('{objectsCount} עצמים מהספרייה', { objectsCount: this.geometry.objects.length }) : tr('אין עצמים') },
      { id: 'connectors', label: tr('מחברים'), count: this.geometry ? tr('{connectorsCount} מדרגות, רמפות ומעליות', { connectorsCount: this.geometry.connectors.length }) : tr('אין מחברים') },
      { id: 'states', label: tr('מצבי חדרים'), count: this.layers.has('states') ? (counts.states ? tr('{states} עם מצב · תאורה, תנועה, פתחים פתוחים, טמפרטורה', { states: counts.states }) : tr('תאורה, תנועה, פתחים פתוחים, טמפרטורה')) : tr('מוסתר') },
    ];
    return html`<div class="panel" role="group" aria-label=${tr('שכבות פעילות')} data-layers-panel>
      <h3>${tr('שכבות פעילות')}</h3>
      <div class="sub">${tr('הצג רק מה שרלוונטי כרגע')}</div>
      ${rows.map((r) => html`<div class="prow"><span class="lbl">${r.label}<span class="cnt">${r.count}</span></span><sw-toggle ?checked=${this.layers.has(r.id)} label=${r.label} labelHidden data-layer=${r.id} @change=${(e: CustomEvent<{ checked: boolean }>) => { const next = new Set(this.layers); if (e.detail.checked) next.add(r.id); else next.delete(r.id); this.setLayers(next); }}></sw-toggle></div>`)}
      ${this.bundle?.imageUrl
        ? html`<div class="prow"><span class="lbl">${tr('תמונת התוכנית')}<span class="cnt">${this.planImage ? tr('הקובץ שנטען, מתחת למבנה') : tr('מוסתרת · המבנה על רקע נקי')}</span></span><sw-toggle ?checked=${this.planImage} label=${tr('תמונת התוכנית')} labelHidden data-plan-background @change=${(e: CustomEvent<{ checked: boolean }>) => this.setPlanImage(e.detail.checked)}></sw-toggle></div>`
        : nothing}
      <div class="pnote"><sw-icon name="shield" size=${14}></sw-icon><span>${tr('מתג משנה תצוגה בלבד; ייבוא ישות אינו מעניק הרשאת שליטה בה.')}</span></div>
      ${this.renderSkinExport()}
    </div>`;
  }

  /** The floor's control images for a future skin (an admin export, not an everyday tool): out of the main toolbar since
   * 2026-09-30 - a small ghost button at the foot of the layers panel, only in the 3D view, only for editors, and not on a phone while the option "הסתרת כפתור תמונות בקרה בנייד" is on (the default). */
  private renderSkinExport() {
    const b = this.bundle;
    if (!this.shows3d || b?.source !== 'api' || !b.permissions.edit || this.phone.restricted('control_images')) return nothing;
    return html`<div class="pexport">
      <sw-button variant="ghost" size="sm" icon="image" data-skin-controls-export ?disabled=${this.skinBusy} title=${tr('תמונות הבקרה של הקומה לסקין עתידי (אורות כבויים / דולקים), מהמבנה המפורסם, בלי תוויות — נשמרות במתקן בלבד')} @click=${() => this.exportControlImages()}>${this.skinBusy ? tr('מצלם…') : tr('תמונות בקרה')}</sw-button>
      ${this.skinNote ? html`<span class="note" data-skin-note>${this.skinNote}</span>` : nothing}
      <sw-button variant="ghost" size="sm" icon="image" data-bake-run ?disabled=${this.bakeBusy || !this.geometry} title=${BAKE_TITLE_HE} @click=${() => this.runBake()}>${this.bakeBusy ? tr('מכין…') : BAKE_BUTTON_HE}</sw-button>
      <span class="note" data-bake-note>${this.bakeNote || bakeStatus(b, STILL_RECIPE_Q2)}</span>
    </div>`;
  }

  /** CR-029 S3: draw the floor's stills, masks and lightmap in this browser and store them (an editor tool next to the control
   * images; floor-stills.runFloorBake). The map is reloaded afterwards so the bundle lists the new set. */
  /** CR-029 S3, owner 2026-10-11: with `plan.bakes.bake_trigger = auto` an editor opening a floor whose stills are missing or
   * outdated starts the bake in this browser by itself - once per floor per page, only with WebGL, never in demo mode. */
  private autoBaked = new Set<string>();
  private async maybeAutoBake(): Promise<void> {
    const b = this.bundle;
    if (!b || b.source !== 'api' || !b.permissions.edit || !this.geometry || this.bakeBusy || this.autoBaked.has(b.floorId) || !webglAvailable()) return;
    const s = await productSettings().catch(() => null);
    if (s?.['plan.bakes']?.bake_trigger !== 'auto' || !autoBakeWanted(b, STILL_RECIPE_Q2)) return;
    this.autoBaked.add(b.floorId);
    await this.runBake();
  }

  private async runBake(): Promise<void> {
    const b = this.bundle;
    if (!b || b.source !== 'api' || !this.geometry || this.bakeBusy) return;
    this.bakeBusy = true;
    this.bakeNote = tr('מכין תמונות ותאורה…');
    try {
      this.bakeNote = await runFloorBake({ bundle: b, geometry: this.geometry, catalog: this.catalog3d, live: this.sceneMemo?.all ?? null,
        onProgress: (t) => { this.bakeNote = t; }, cancelled: () => !this.isConnected || this.bundle?.floorId !== b.floorId });
      if (this.isConnected && this.bundle?.floorId === b.floorId) this.bundle = { ...b, bakes: (await loadMap(b.floorId)).bakes ?? null };
    } finally {
      this.bakeBusy = false;
    }
  }

  /** T085: one button per lighting circuit of the published structure - its switch state, and the toggle through the
   * existing entity action path (the same permission, the same confirmation rules, the same audit). */
  private renderCircuitStrip() {
    const b = this.bundle;
    const states = b?.circuitStates ?? {};
    const ids = Object.keys(states);
    if (!b || !ids.length) return nothing;
    const act = this.action;
    return html`<div class="circuits ${this.panel || this.sideList ? 'shifted' : ''}" role="group" aria-label=${tr('מעגלי תאורה')} data-circuit-strip>
      ${ids.map((id) => {
        const s = states[id];
        const on = s.state === 'on';
        // the entity card's guards (circuitAction, shared with a lamp click in the 3D): no second send while one for this
        // switch is in flight, none on a stale screen or an unavailable switch
        const { spec, blocked, why } = circuitAction(s, { busy: !!act?.busy && act.entityId === s.entity_id, stale: this.screenState === 'stale' });
        const stale = this.screenState === 'stale' || !s.fresh;
        const note = !s.available ? tr('לא זמין') : stale ? tr('לא מעודכן') : '';
        return html`<button class="circuit ${on ? 'on' : ''} ${note ? 'muted' : ''}" data-circuit-toggle=${id} data-state=${s.state ?? 'unknown'} data-available=${s.available ? 'yes' : 'no'} style=${`--kc: var(--sw-${circuitToken(s.color_token) ?? 'circuit-1'})`} ?disabled=${blocked}
            title=${why ?? (on ? tr('כיבוי המעגל') : tr('הדלקת המעגל'))} @click=${() => { if (spec && !blocked) this.trigger(s.entity_id, spec); }}>
          <i></i><span>${s.name ?? id}</span><span class="cnt">${countLabel(s.member_ids.length, tr('מנורה אחת'), tr('מנורות'))} · ${s.state === null ? tr('לא ידוע') : on ? tr('דולק') : tr('כבוי')}${s.power_w ? ` · ${s.power_w} W` : ''}${note ? html` · <span class="cnote" data-circuit-note>${note}</span>` : nothing}</span>
        </button>`;
      })}
      ${act && ids.some((id) => states[id].entity_id === act.entityId)
        ? html`<span class="cstatus" data-circuit-status>${act.error ? html`<span class="err" data-circuit-error role="alert">${act.error}</span>` : act.record ? ACTION_STATUS_LABEL[act.record.status] + (act.record.error ? ` · ${ACTION_ERROR_LABEL[act.record.error] ?? act.record.error}` : '') : act.busy ? tr('שולח…') : ''}</span>`
        : nothing}
    </div>`;
  }

  private renderStage() {
    const b = this.bundle;
    if (this.loadError) return html`<div class="cover"><sw-state-panel state="error" hint=${this.loadError} actionLabel=${t('states.retry')} @action=${() => this.load()}></sw-state-panel></div>`;
    if (this.noFloors) return html`<div class="cover"><sw-state-panel icon="map" state="empty" heading=${tr('עדיין אין קומות')} hint=${tr('צור אתר, מבנה וקומה ואז ייבא תוכנית קומה.')}><div style="margin-block-start:10px">${canOpen('#/explore/sites') ? html`<sw-button variant="primary" icon="building" @click=${() => navigate('/explore/sites')}>${tr('לאתרים ומבנים')}</sw-button>` : nothing}</div></sw-state-panel></div>`;
    if (!b) return html`<div class="cover"><sw-state-panel state="loading"></sw-state-panel></div>`;
    switch (this.screenState) {
      case 'loading':
        return html`<div class="cover"><sw-state-panel state="loading"></sw-state-panel></div>`;
      case 'error':
        return html`<div class="cover"><sw-state-panel state="error" actionLabel=${t('states.retry')}></sw-state-panel></div>`;
      case 'forbidden':
        return html`<div class="cover"><sw-state-panel state="forbidden"></sw-state-panel></div>`;
      default:
        break;
    }
    if (this.screenState === 'empty' || b.planStatus === 'none') {
      return html`<div class="cover">
        <sw-state-panel icon="map" state="empty" heading=${t('floor.noPlan')} hint=${this.phone.restricted('structure') ? tr('העלאת תוכנית זמינה במחשב.') : b.permissions.import ? t('floor.noPlanHint') : tr('עורך המפות של הקומה יכול להעלות תוכנית.')}>
          <div style="display:flex;gap:8px;margin-block-start:10px;justify-content:center;flex-wrap:wrap">
            ${b.permissions.import && !this.phone.restricted('structure') ? html`<sw-button variant="primary" icon="upload" @click=${() => navigate(`/explore/floors/${b.floorId}/import`)}>${t('floor.uploadPlan')}</sw-button>` : nothing}
            ${canOpen('#/live/wall') ? html`<sw-button icon="list" @click=${() => navigate('/live/wall')}>${t('floor.listView')}</sw-button>` : nothing}
          </div>
        </sw-state-panel>
      </div>`;
    }
    return html`
      ${this.screenState === 'stale' || this.screenState === 'partial'
        ? html`<div class="banner"><sw-state-panel icon="map" compact state=${this.screenState}></sw-state-panel></div>`
        : this.liveLostAt || this.newPlan
        ? this.renderLiveNote()
        : b.needsAlignment
          ? html`<div class="banner"><sw-state-panel compact state="partial" heading=${tr('פריטים הוצבו על גרסת תוכנית קודמת')} hint=${tr('בדוק שהמיקומים עדיין נכונים על הרקע החדש (עורך התוכנית).')}></sw-state-panel></div>`
          : nothing}
      ${this.shows3d ? this.render3d(b) : nothing}
      <sw-plan-canvas
        style=${this.shows3d ? 'display:none' : ''}
        .planWidth=${b.width}
        .planHeight=${b.height}
        .plan=${b.planSvg}
        .imageUrl=${b.imageUrl}
        .hideImage=${!this.planImage}
        .geometry=${this.layers.has('structure') || this.layers.has('objects') || this.layers.has('connectors') ? this.geometry : null}
        .hideStructure=${!this.layers.has('structure')}
        .hideObjects=${!this.layers.has('objects')}
        .hideConnectors=${!this.layers.has('connectors')}
        .selectedGeomId=${this.focusedObjectId}
        .structureLevel=${this.levelFilter}
        .catalog=${this.catalogLookup}
        .anchorPositions=${this.anchorPositions}
        .circuitStates=${this.circuitStateMap}
        .entityStates=${this.entityStateMap}
        .markers=${this.markers}
        .selectedId=${this.selectedId}
        .selectedIds=${this.multi ? this.picked : []}
        .boxSelect=${this.multi}
        @box-select=${(e: CustomEvent<{ ids: string[] }>) => this.addPicks(e.detail.ids)}
        .zones=${this.layers.has('zones') ? zonesWithChips(b.zones).map((z) => ({ ...z, chip: z.chip ?? zoneChip(this.presenceSnap, z.area_id), chipTone: z.chip ? undefined : zoneTone(this.presenceSnap, z.area_id) ?? undefined })) : []}
        .floorImage=${b.floorImages}
        .hideFloorImage=${!this.layers.has('photo')}
        .roomStates=${this.roomStateLayer}
        .selectedZoneId=${this.selectedZoneId}
        .dimEntities=${this.screenState === 'stale'}
        @zone-select=${(e: CustomEvent<{ id: string }>) => this.onZoneSelect(e.detail.id)}
        @marker-select=${this.onSelect}
        @view-change=${this.onViewChange}></sw-plan-canvas>
      ${this.threeState === 'loading' ? html`<div class="cover" data-3d-loading><sw-state-panel state="loading" hint=${tr('טוען תלת-ממד…')}></sw-state-panel></div>` : nothing}
      ${this.threeState === 'error' ? html`<div class="banner" data-3d-load-error><sw-state-panel compact state="error" heading=${tr('תלת-ממד לא נטען')} hint=${this.threeError}></sw-state-panel></div>` : nothing}
      <div class="floorchip" data-floorchip><sw-icon name="building" size=${14}></sw-icon>${b.floorName}</div>
      ${b.levels.length > 1 ? html`<div class="levelbar">${renderLevelChips(b.levels, this.levelFilter, (id) => { this.levelFilter = id; this.stackFocus = null; })}${this.renderStackSwitch()}</div>` : nothing}
      ${b.source === 'api' && this.buildingFloors.length > 1 && !this.shows3d
        ? html`<div class="floorbtns" role="group" aria-label=${tr('מעבר מהיר בין קומות')} data-floor-buttons>
            ${this.buildingFloors.map((f) => html`<button class=${f.id === this.floorId ? 'on' : ''} data-floor-button=${f.id} title=${`${f.name}${f.hasPlan ? '' : tr(' · אין תוכנית')}`} aria-pressed=${f.id === this.floorId} @click=${() => { if (f.id !== this.floorId) navigate(`/explore/floors/${f.id}`); }}>${f.short}</button>`)}
          </div>`
        : nothing}
      ${this.shows3d ? this.renderFloorStrip() : nothing}
      ${this.panel ? this.renderPanel() : nothing}
      ${this.renderSharedMembers()}
      ${this.renderRoomCard()}
      ${this.renderCircuitStrip()}
      ${this.multi ? this.renderPickbar() : nothing}
      ${this.renderSideList()}
      ${this.renderSaveDialog()}
      ${this.shows3d ? nothing : html`<div class="legend" aria-label=${tr('מקרא')}>
        ${b.zones.length && this.layers.has('zones') ? html`<span><i style="--lg: var(--sw-accent); border-radius: var(--sw-r-2xs); opacity: 0.5"></i>${tr('{zonesCount} אזורים', { zonesCount: b.zones.length })}</span>` : nothing}
        <span><i style="--lg: var(--sw-accent)"></i>${tr('חי')}</span>
        <span><i style="--lg: var(--sw-stale)"></i>${tr('לא מעודכן')}</span>
        <span><i style="--lg: var(--sw-offline)"></i>${tr('מנותק')}</span>
        <span><i style="--lg: var(--sw-forbidden)"></i>${tr('ללא הרשאה')}</span>
        <span><i style="--lg: var(--sw-menu-surface); box-shadow: 0 0 0 1px var(--sw-border-strong)"></i>${tr('התקן')}</span>
      </div>`}
      ${this.renderCard()}
      ${this.renderConfirm()}
      ${this.renderRoomConfirm()}
      ${this.ticketFor ? html`<ticket-map-create open .element=${this.ticketFor} @close=${() => (this.ticketFor = null)}></ticket-map-create>` : nothing}
    `;
  }

  render() {
    const b = this.bundle;
    const floors = this.floors;
    const current = floors.find((f) => f.id === this.floorId);
    const cameraCount = b ? (b.source === 'demo' ? current?.cameraCount ?? 0 : b.anchors.filter((a) => a.resource_type === 'camera').length) : 0;
    const apiFloor = this.tree?.source === 'api' ? this.tree.sites.flatMap((s) => (s.buildings ?? []).flatMap((x) => x.floors ?? [])).find((f) => f.id === this.floorId) : null;
    // AUDIT30-I4 (#6, #8): the page frame is the product's <sw-page> (flush: the map takes the whole body); the title is its H1 on the
    // --sw-h1 tokens, the crumbs its crumbs slot, the tools its actions; the counts line stays a light-DOM row so the short landscape
    // viewport can still drop it
    const title = this.embedded ? '' : b ? `${b.buildingName} – ${b.floorName}` : tr('מפת קומה');
    return html`
      <sw-page flush wide class="fpage" data-head heading=${title}>
        ${this.embedded ? nothing : html`<div class="crumbs" slot="crumbs">
            <a data-content href="#/explore/sites">${b?.siteName ?? tr('אתרים')}</a><sw-icon name="chevron" size=${11}></sw-icon>
            <a data-content href="#/explore/buildings/${b?.source === 'api' ? apiFloor?.building_id ?? 'bld-a' : 'bld-a'}/floors">${b?.buildingName ?? ''}</a><sw-icon name="chevron" size=${11}></sw-icon>
            <span>${b?.floorName ?? ''}</span>
          </div>`}
        <div class="tools" slot="actions" data-tools>
          <div class="layers" role="group" aria-label=${t('floor.layers')}>
            ${LAYERS.filter((l) => (l.id !== 'cameras' || mapCameraLayerShown(!nvrLess(), cap('cameras_available'))) && (l.id !== 'photo' || !!b?.floorImages)).map((l) => html`<button class=${this.layers.has(l.id) ? 'on' : ''} title=${l.label()} aria-label=${l.label()} aria-pressed=${this.layers.has(l.id)} @click=${() => this.toggleLayer(l.id)}><sw-icon name=${l.icon} size=${14}></sw-icon></button>`)}
          </div>
          <sw-button icon="cube" aria-pressed=${this.shows3d} data-view-3d ?disabled=${!this.shows3d && (!this.can3d || this.threeState === 'loading')}
            title=${!webglAvailable() ? WEBGL_UNAVAILABLE_HE : !this.hasScene ? tr('אין מבנה מפורסם לקומה הזו') : tr('מקש 3')} @click=${() => this.toggle3d()}>${this.shows3d ? '2D' : '3D'}</sw-button>
          ${webglAvailable() ? nothing : html`<span class="note" data-3d-unavailable>${WEBGL_UNAVAILABLE_HE}</span>`}
          ${this.compact ? nothing : html`<sw-button icon="layers" aria-pressed=${this.panel} @click=${() => this.togglePanel()}>${t('floor.layers')}</sw-button>
          ${b && b.source === 'api' ? html`<sw-button icon="list" aria-pressed=${this.sideList} data-sidelist-toggle @click=${() => this.toggleSideList()}>${tr('רשימה')}</sw-button>${nvrLess() || this.embedded ? nothing : html`<sw-button icon="grid" aria-pressed=${this.multi} data-multi-toggle @click=${() => this.setMulti(!this.multi)}>${tr('בחירת מצלמות')}</sw-button>`}` : nothing}`}
          ${this.embedded ? nothing : html`<sw-field style="min-inline-size:280px"><select aria-label=${t('floor.switcher')} @change=${(e: Event) => navigate(`/explore/floors/${(e.target as HTMLSelectElement).value}`)}>${floors.map((f) => html`<option value=${f.id} ?selected=${f.id === this.floorId}>${tr('{bidi} · {cameraCount} מצלמות{v}', { bidi: bidi(f.name), cameraCount: f.cameraCount, v: f.hasPlan ? '' : tr(' · אין תוכנית') })}</option>`)}</select></sw-field>`}
        </div>
        ${this.embedded ? nothing : html`<div class="sub fsub">
            <span>${tr('{cameraCount} מצלמות{v}{v2}', { cameraCount, v: b && b.source === 'api' ? tr(' · {v} התקנים{v2}', { v: b.anchors.length - cameraCount, v2: b.zones.length ? tr(' · {zonesCount} אזורים', { zonesCount: b.zones.length }) : '' }) : '', v2: b?.source === 'demo' ? tr(' · נתוני הדגמה') : b?.planStatus === 'published' ? tr(' · תוכנית מפורסמת') : '' })}</span>
            ${apiFloor?.draft_version_id ? html`<sw-badge kind="stale" label=${tr('טיוטת תוכנית ממתינה לפרסום')}></sw-badge>` : nothing}
          </div>`}
        <div class="stage" data-stage>${this.renderStage()}</div>
      </sw-page>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'explore-floor-map': ExploreFloorMap;
  }
}
