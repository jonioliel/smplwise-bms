import { tr } from '../i18n/msg/map';
import { LitElement, html, css, nothing, type PropertyValues } from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import '../components/sw-button';
import '../components/sw-chip';
import { SceneView, renderControlImage, WALK_ENTRY_MS, type QualityLevel, type SceneHit, type ScenePreset } from './scene-three';
import { CONTROL_BACKDROP, CONTROL_H, CONTROL_W, controlColor } from './skin-control';
import { keepIsos, type SceneDescription, type ScenePart, type Vec3 } from './scene-builder';
import { WEBGL_UNAVAILABLE_HE, detectGpuClass } from './webgl';
import { productSettings } from '../api/prefs';
import type { LevelDots } from './room-state';
import { PROBE_FALLBACK_MS, PROBE_FIRST_FRAME_MS, PROBE_MS, PROBE_WARM_FRAMES, SETTINGS_WAIT_MS, withTimeout } from './timing';
import { PHONE_STAGE_PX, PILL_CAP, PILL_CAP_PHONE } from './scene-frame';
import { resolvePillOverlaps, type PillBox } from './pill-layout';
import { FpsWatch, recoverFps } from './quality-mode';
import { cachedOwnMode, loadOwnMode, saveOwnMode } from '../api/plan-quality';
import { WalkSession } from './walk-session';
import { KioskIdle, PauseGate, type IdleReason } from './kiosk-idle';
import { PointerLockGate } from './pointer-lock-gate';
import { drawMinimap, type MinimapFrame } from './walk-minimap';
import { DOOR_STATE_HE, type WalkStart, type WalkWorld } from './walk-world';
import type { WalkEvent } from './walk-controller';
import './walk-hud';
import type { SwWalkHud, WalkHudField, WalkHudGoto, WalkHudRoute } from './walk-hud';
import { WalkTouchUi } from './walk-touch-ui';
import { DEFAULT_VIEW, planViewPrefs, type PlanViewDials } from '../api/plan-view';
import { DEFAULT_FLOOR_FINISH } from './floor-finish';
import { RUNG_HE, asMode, autoStart, drawnRung, levelRung, probes, rungLevel, RUNGS, nextDown, type GpuClass, type QualityMode, type Rung } from './quality-ladder';
import { styleFor } from './look-style';
import { ZOOM_CSS, renderZoom, watchZoomRoom } from './zoom-buttons'; // PLAN3D-FURNMERGE-2434
import { PageLookController } from '../design/page-look';
import { pillInk } from './pill-ink';
import { RoomPillLayer, roomPillStyles } from './room-pill-view';
import { DEFAULT_PILL_PREFS, type RoomPill, type RoomPillPrefs } from './room-pills';
import type { LevelTag } from './stack-layout';
import { FocusMover, focusPose, type CameraPose, type FocusInset } from './room-focus';
import { HUD_EDGE, HUD_MINIMAP, HUD_MINIMAP_PHONE, HUD_PHONE_MAX, HUD_PILL_ROW, type HudCorner } from './hud-layout';
import { t } from '../i18n/he';
import { TIME_BAND_HE, hourLabel, moodInstant, resolveSite, siteInstant, siteLocal, timeBand, type LightMood, type ResolvedSite } from './sun';
import { dateInputLang } from '../api/day-format';
import { ToastController } from '../components/toast-controller';
export { PROBE_FALLBACK_MS, PROBE_FIRST_FRAME_MS, PROBE_MS, PROBE_WARM_FRAMES, SETTINGS_WAIT_MS } from './timing';
/** The browser's cache of the viewer's own mode (api/plan-quality.ts; the server keeps it per user in /me/prefs). */
export { QUALITY_KEY } from '../api/plan-quality';
/** CR-029 S3: the still renderer rides in this lazy chunk (it needs SceneView; a second importer of scene-three would split it
 * out of the chunk - unit-three-chunk.spec.ts). The floor map's bake tool imports it from here. */
export { SceneStillRenderer, encodePng } from './still-render-scene';

const EXPORT_FAILED_HE = tr('ייצוא glTF נכשל');
const FALLBACK_HE = tr('עבר לרמה סכמטית — קצב הפריימים היה נמוך');
/** The automatic ladder lowered the rung (only in the `auto` mode). */
const fallbackHe = (r: Rung): string => (r === 'schematic' ? FALLBACK_HE : tr('עבר ל{rung} — קצב הפריימים היה נמוך', { rung: RUNG_HE[r] }));
/** CR-029 S1: the host builds the description with the realistic part (it listens to `realistic-change`). */
export interface RealisticChangeDetail {
  on: boolean;
}
/** The site clock ticks the sun once a minute in the `clock` time source. */
const CLOCK_TICK_MS = 60_000;
const TOAST_MS = 4000;
/** An automatic fallback holds for the session: the device does not get re-measured on every mount (a new explicit choice does). */
const FALLBACK_KEY = 'sw.plan3d.fallback';
/** K88: the viewer's night-mode choice for this browser. */
const NIGHT_KEY = 'sw.plan3d.night';
/** The walk guard's session flag (CR-029 section 3.4): separate from the auto mode's fallback (coordinator 2026-10-11). */
const WALK_GUARD_KEY = 'sw.plan3d.walkguard';
const DEFAULT_MIN_FPS = 30;
export { PILL_CAP } from './scene-frame';
/** The pill's bottom edge sits this far above its point, so the object under it stays clickable from straight above. */
const PILL_GAP_PX = 6;
/** The clear space between two stacked pills (ST7-odd: a pill raised off another). */
const PILL_STACK_GAP_PX = 2;

export interface PartSelectDetail {
  id: string | null;
  kind: string | null;
}
interface PartHoverDetail {
  id: string;
  kind: string;
  label: string;
  x: number;
  y: number;
}
export interface LevelSelectDetail {
  id: string | null;
}
interface StripLevel {
  id: string;
  name: string;
  elevation_m: number;
}
/** CR-029 S4: the walk asks the host for a description with the walk world (`on`), or tells it the walk ended. */
export interface WalkChangeDetail {
  on: boolean;
}
/** CR-029 S3: the live ladder is exhausted on this device (no WebGL, or level 1 under the frame budget with a current still
 * set): the host may swap to the pre-rendered stills (quality-ladder.ts viewMode). */
interface StillsFallbackDetail {
  reason: 'webgl' | 'fps';
}
/** CR-029 S4: a stair to another floor was walked to its top - "continue to that floor" (a document load, not a walk). */
export interface FloorRequestDetail {
  floorId: string;
}
/** What the element keeps in its top-end corner (owner 2026-10-13, map/hud-layout.ts): the time pill (the realistic level), the walk's minimap, or nothing.
 * The host stacks its own corner blocks (the floor map's circuit buttons) below it. Sent when it changes, and once after the first render. */
export interface HudCornerDetail {
  corner: HudCorner;
}
/** CR-029 S5-B: the kiosk idle phase changed (`idle`: the slotted still is shown and the frame loop is stopped). */
interface KioskIdleDetail {
  idle: boolean;
  reason: IdleReason;
}
/** The input that keeps a kiosk awake, read on the window (capture, passive): a touch or a key anywhere on the page counts. */
const ACTIVITY_EVENTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'] as const;
const LOCK_REFUSED_HE = tr('נעילת סמן אינה זמינה בדף הזה — המבט נשאר בגרירה');
/** LOOK_SPEC section 9: the walk's field of view - desktop, touch, portrait. */
const WALK_FOV = { desktop: 62, touch: 70, portrait: 76 } as const;
/** The crosshair turns to a device within this distance (LOOK_SPEC section 9). */
const WALK_ACT_M = 3.5;
const WALK_TOAST_MS = 2600;
const NO_STARTS: WalkStart[] = [];

const ORIGIN: Vec3 = [0, 0, 0];
/** The strip's levels as it draws them (id, name, elevation, in order). */
function sameLevels(a: readonly StripLevel[], b: readonly StripLevel[] | undefined): boolean {
  if (a === b) return true;
  if (!b || a.length !== b.length) return false;
  return a.every((l, i) => l.id === b[i].id && l.name === b[i].name && l.elevation_m === b[i].elevation_m);
}
/** The strip's state dots as it draws them (per level: the presence fade, an open opening, a lit room). */
function sameDots(a: Record<string, LevelDots>, b: Record<string, LevelDots> | undefined): boolean {
  if (a === b) return true;
  if (!b) return false;
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  return ka.every((k) => {
    const x = a[k];
    const y = b[k];
    return !!y && x.presence === y.presence && x.open === y.open && x.lit === y.lit;
  });
}
/** The last value this module wrote to an element's inline style property: a write only when it changes (PERF3D-295 - the
 * per-frame label layout rewrote every label's display and transform on every drawn frame). */
const written = new WeakMap<HTMLElement, { display?: string; transform?: string }>();
function setStyle(el: HTMLElement, prop: 'display' | 'transform', value: string): void {
  let w = written.get(el);
  if (!w) written.set(el, (w = {}));
  if (w[prop] === value && el.style[prop] === value) return;
  w[prop] = value;
  el.style[prop] = value;
}

/** A download name without whitespace or path characters (Hebrew letters stay): "plan-3d-אולם 3D" -> "plan-3d-אולם-3D". */
function safeFileName(name: string): string {
  return name.replace(/[\s/\\:*?"<>|]+/g, '-').replace(/-{2,}/g, '-').replace(/^-|-$/g, '') || 'plan-3d';
}

/** Where the walk resumes on a floor reached by a stair from `fromFloor` (CR-029 section 4.3): just off the mouth of the
 * twin stair that leads back there, facing away from it; null = the floor has no such twin (its default start then). */
function twinStart(world: WalkWorld, fromFloor: string): WalkStart | null {
  const band = world.bands.find((b) => b.farFloor?.id === fromFloor);
  const ramp = band?.ramps[0];
  if (!band || !ramp) return null;
  const len = Math.hypot(ramp.b[0] - ramp.a[0], ramp.b[1] - ramp.a[1]) || 1;
  const ux = (ramp.b[0] - ramp.a[0]) / len;
  const uz = (ramp.b[1] - ramp.a[1]) / len;
  const heading = ((Math.atan2(-ux, uz) * 180) / Math.PI + 360) % 360; // the bearing of (-ux, -uz): away from the stair
  return { id: `twin:${band.id}`, kind: 'centre', label: '', level: band.from, x: ramp.a[0] - ux * 0.6, z: ramp.a[1] - uz * 0.6, heading_deg: heading, pitch_deg: 0, eye_m: null };
}

/** A token colour with an alpha for the minimap's fills (#rgb / #rrggbb; any other form is used as it is). */
export function withAlpha(color: string, a: number): string {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim());
  if (!m) return color;
  const h = m[1].length === 3 ? m[1].split('').map((c) => c + c).join('') : m[1];
  return `rgba(${parseInt(h.slice(0, 2), 16)}, ${parseInt(h.slice(2, 4), 16)}, ${parseInt(h.slice(4, 6), 16)}, ${a})`;
}

const KIND_HE: Record<string, string> = { wall: tr('קיר'), opening: tr('פתח'), object: tr('עצם'), connector: tr('מחבר'), camera: tr('מצלמה'), entity: tr('ישות'), zone: tr('חדר'), label: tr('תווית'), level: tr('מפלס') };

const readStore = (store: 'local' | 'session', key: string): string | null => {
  try {
    return (store === 'local' ? localStorage : sessionStorage).getItem(key);
  } catch {
    return null;
  }
};
const writeStore = (store: 'local' | 'session', key: string, value: string | null): void => {
  try {
    const s = store === 'local' ? localStorage : sessionStorage;
    if (value === null) s.removeItem(key);
    else s.setItem(key, value);
  } catch {
    /* private mode: the choice lives for this page only */
  }
};
/** How a mode is stored per browser: the level digits for schematic / full (the stored values of before), names otherwise. */
/** PLAN3D-POLISH-2430: the framing margins of the overview presets (CSS px): every edge, and the top band the host's floor buttons /
 * level chips stand in on a stage at least FRAME_TALL_STAGE_PX tall. */
const FRAME_MARGIN_PX = 12;
const FRAME_TOP_PX = 52;
const FRAME_TALL_STAGE_PX = 480;
const storedMode = (m: QualityMode): string => (m === 'schematic' ? '1' : m === 'full' ? '2' : m);

/**
 * The schematic 3D view of a floor (T087, design 10.3; CR-006 slice 1a): a SceneView on a canvas, the presets (top /
 * isometric / perspective / from a camera), the view mode (quality-mode.ts: the installation default `plan.quality`,
 * overridden by the viewer's own choice - /me/prefs, cached in this browser; only the `auto` mode falls back to level 1
 * when level 2 keeps missing the frame budget, a chosen `full` mode shows a hint instead), the level thumbnail strip (small isometric renders from the same scene, cached per level and bounded by the
 * listed levels like the building page's cache), the export, the hover label and the data attributes the tests read.
 * The screen builds the description (scene-builder) and owns the selection and the level filter: `selectedId` comes in
 * as a source id, `part-select` goes out with one; `activeLevel` comes in, `level-select` goes out. This module is
 * loaded through a dynamic import: importing it is what fetches the three chunk.
 */
@customElement('sw-plan-3d')
export class SwPlan3d extends LitElement {
  protected readonly pageLook = new PageLookController(this); // the page's scheme / skin on the host (SW-TOGGLE-LTR-2640)
  @property({ attribute: false }) description: SceneDescription | null = null;
  @property() selectedId: string | null = null;
  @property({ attribute: false }) preset: ScenePreset = 'iso';
  /** What the framing belongs to - the floor the screen shows (T087 tuning, 0.1.89 list). A change re-applies the preset
   * with the next description, so a floor switched while in 3D is framed on its own extent instead of keeping the previous
   * floor's camera; a live state push keeps the key and never moves the camera. Unset: framed once per mount. */
  @property() frameKey: string | null = null;
  @property({ attribute: false }) cameras: { id: string; label: string }[] = [];
  @property({ attribute: false }) labels: Record<string, string> = {};
  @property() exportName = 'plan-3d';
  /** The levels of the strip (every level of the floor, whatever the filter) and the one the screen shows (null = all).
   * Compared by value (PERF3D-295): the floor map hands a new array on every render of its own (a push, a fade tick), which
   * re-rendered this element - its labels, its strip - for nothing. */
  @property({ attribute: false, hasChanged: (a: StripLevel[], b: StripLevel[] | undefined) => !sameLevels(a, b) }) levels: StripLevel[] = [];
  @property() activeLevel: string | null = null;
  /** The description the thumbnails draw from: every level of the floor (the screen's filtered one when it shows all). */
  @property({ attribute: false }) thumbnailScene: SceneDescription | null = null;
  /** The state dots of the strip (CR-006 1b, room-state.ts): per level, the presence fade, an open opening, a lit room -
   * drawn over the cached thumbnail, never into it (a state push redraws no thumbnail). */
  @property({ attribute: false, hasChanged: (a: Record<string, LevelDots>, b: Record<string, LevelDots> | undefined) => !sameDots(a, b) }) levelDots: Record<string, LevelDots> = {};
  /** The installation default when the viewer has not chosen (the host may pass it - a mode, or a level 1 / 2 read as
   * schematic / full; else the element asks the settings). */
  @property({ attribute: false }) qualityDefault: QualityMode | QualityLevel | null = null;
  /** A sustained rate under this during the probe drops `auto` to level 1 (and shows the hint in `full`); 0 disables the
   * probe (tests, measurements). */
  @property({ type: Number }) minFps = DEFAULT_MIN_FPS;
  /** Render every frame instead of on demand - only for measuring the frame rate (the live spec, Task 10). */
  @property({ type: Boolean, reflect: true, attribute: 'data-measure' }) continuous = false;
  /** CR-029 S4: the host can build a description with the walk world (it listens to `walk-change`): the "סיור" button shows. */
  @property({ type: Boolean }) walkable = false;
  /** CR-029 S3: the shown level has a current still set - after the session fallback to level 1, level 1 is measured once more
   * and a miss fires `stills-fallback` (without stills the ladder ends at level 1, exactly as before). */
  @property({ type: Boolean }) stillsAvailable = false;
  /** CR-029 S5-B, the kiosk: seconds without input or plan change before the view idles (the slotted `idle-still` replaces it and
   * the frame loop stops; kiosk-idle.ts); 0 = never (a desk). */
  @property({ type: Number }) idleS = 0;
  /** CR-029 S5-B: a signature of what the plan shows of the devices (lit rooms, open doors, presence, camera status); a change
   * counts as activity and wakes an idle view. The host computes it (plan-change-key.ts). */
  @property() changeKey = '';
  /** CR-029 S5-B: a mode the host forces (a wall screen's own setting, CR-030): wins over the viewer's choice, the dials and
   * the installation default. null = the usual precedence. */
  @property({ attribute: false }) qualityForce: QualityMode | null = null;
  /** CR-029 S5-B: the wall display's bare view - no bar, strip, time pill, hints or tooltips, and nothing to operate (the canvas takes
   * no pointer: a touch on the plan is a touch on the wall). */
  @property({ type: Boolean, reflect: true }) kiosk = false;
  /** CR-029 S5-B: the look the host forces (a wall's own theme, CR-030): the realistic level's style and sky follow it instead of the
   * viewer's dial and the page's scheme. null = as usual. */
  @property({ attribute: false }) themeForce: 'light' | 'dark' | null = null;
  /** PLAN3D-REALISM-2432: the realistic level's backdrop in the orbit views - the sun's sky, or the dark `studio` sky gradient
   * (no horizon band). PLAN3D-REALISM2-2433: the stored `backdrop` dial (installation <- own, api/plan-view.ts) decides; this
   * property is the host's override (null = the dial). The backdrop in force is reflected as data-backdrop for the stylesheet. */
  @property({ attribute: false }) backdrop: 'sky' | 'studio' | null = null;
  @property({ reflect: true, attribute: 'data-backdrop' }) shownBackdrop: 'sky' | 'studio' = 'sky';
  /** ST7HIST: a fixed instant (UTC ms) the realistic level's sun is drawn for - the history map's cursor, the event's time.
   * Set: the site clock does not tick the sun and the time pill is not shown (the screen owns the time; a slider here would
   * contradict the replayed states). null = the site clock / the slider, as on the live map. */
  @property({ attribute: false }) sunAt: number | null = null;
  /** PLAN3D-R28-UI-2433 (round 28): one pill per room (room-pills.ts groupDescription - the host drops the rooms' names and temperature
   * chips from the description it hands in), the pill settings, the spread levels' tags (stack-layout.ts), the room the room card is
   * open on with the stage edges the card covers (the camera centres the room in the rest; null puts the camera back), and the
   * spread view's always-dark backdrop (`map.stack_backdrop` = dark). Empty / null: the element behaves as before. */
  @property({ attribute: false }) roomPills: RoomPill[] = [];
  @property({ attribute: false }) pillPrefs: RoomPillPrefs = DEFAULT_PILL_PREFS;
  @property({ attribute: false }) levelTags: LevelTag[] = [];
  /** The pills are summarised but not drawn (every level as a building or spread, no level in focus: the level tags speak). */
  @property({ type: Boolean }) pillsHidden = false;
  @property({ attribute: false, hasChanged: (a: unknown, b: unknown) => JSON.stringify(a ?? null) !== JSON.stringify(b ?? null) }) focusRoom: { id: string; pos: Vec3; extent: number; inset: FocusInset } | null = null;
  @property({ type: Boolean, reflect: true, attribute: 'data-stack-dark' }) stackDark = false;
  /** PLAN3D-R32-ANSWERS-2438 (owner note on Q-MAP-7): the spread view locked to the day look (`map.stack_backdrop` = light); the dark
   * lock (stackDark) locks the realistic level's light to night the same way (lockedMood). */
  @property({ type: Boolean, reflect: true, attribute: 'data-stack-light' }) stackLight = false;
  /** PLAN3D-R32-ANSWERS-2438 (Q-MAP-20): the frame probe turned the floor reflections off for this session (before any rung). */
  private reflAutoOff = false;
  /** The last locked-mood instant (moodInstant scans the day: computed once per mood, date and site). */
  private moodCache: { key: string; at: number } | null = null;
  private readonly pillLayer = new RoomPillLayer(this);
  private focusFrom: CameraPose | null = null;
  private readonly focusMover = new FocusMover((p) => this.applyPose(p));
  /** The walk: off, asked of the host (waiting for a description with `walk`), or on. */
  @state() private walkState: 'off' | 'requested' | 'on' = 'off';
  /** The walk's numbers for the walk bar (x, z, heading, level), refreshed at most ~8 times a second. */
  @state() private walkShown: { x: number; z: number; heading: number; level: string } | null = null;
  /** The device under the crosshair within WALK_ACT_M (the hint "<name> · Enter"). */
  @state() private walkAim: SceneHit | null = null;
  /** A short walk message (a closed door, the edge of the plan, the room entered) and its tone. */
  @state() private walkNote: { text: string; tone: 'info' | 'warn' } | null = null;
  /** A stair to another floor reached its top: the "continue to the floor" prompt. */
  @state() private crossFloor: { id: string; name: string | null } | null = null;
  /** The person's look dials (eye height, mouse mode, motion; api/plan-view.ts) - the defaults until they load. */
  private viewDials: PlanViewDials = { ...DEFAULT_VIEW };
  /** CR-029 S5-B: the kiosk is idle (the still shows, the loop is stopped), the machine that decides it, and why the loop is
   * stopped at all (a hidden tab, the idle phase). Pointer lock: a refusal anywhere moves the walk to drag (pointer-lock-gate.ts). */
  @state() private idle = false;
  @state() private hasIdleStill = false;
  private kioskIdle: KioskIdle | null = null;
  private readonly pauseGate = new PauseGate();
  private readonly lockGate = new PointerLockGate(undefined, () => this.onLockRefused());
  private lockStop: (() => void) | null = null;
  private readonly onActivity = (): void => this.kioskIdle?.input();
  private walk: WalkSession | null = null;
  private walkNoteTimer = 0;
  private walkShownAt = 0;
  private walkAimAt = 0;
  private minimapFrame: MinimapFrame | null = null;
  /** The floor the walk came from (a stair's "continue to the floor"): the walk resumes at the twin stair of the new floor. */
  private walkArrivedFrom: string | null = null;
  @state() private hover: PartHoverDetail | null = null;
  /** The DOM labels of the description - the temperature chips (1b) and the entity pills (1c): laid out on the
   * projected points after every drawn frame, readable at any zoom, RTL, in the theme's tokens, hidden behind the
   * camera (three draws no sprite for them). Derived in willUpdate from the description, never a second update. */
  private overlays: ScenePart[] = [];
  private overlayById = new Map<string, ScenePart>();
  /** The measured size of every pill by part id and text (ST7-odd: the overlap pass of layoutOverlays). */
  private pillSizes = new Map<string, { w: number; h: number }>();
  /** Pills left out by the cap (the "+N" hint). */
  private hiddenPills = 0;
  @state() private ready = false;
  @state() private exporting = false;
  /** WebGL could not start: the whole stage says so. */
  @state() private error = '';
  /** An export failed: a toast that clears itself; the view stays. */
  /** CR-CMP2-TOAST-2440 (07:F12): the flash message and its one timer (stopped when the element leaves the page). */
  private readonly toaster = new ToastController(this, { ms: TOAST_MS });
  private get toast(): string {
    return this.toaster.text;
  }
  /** The viewer's own mode (the browser's cache at once, the server's /me/prefs value when it answers; null = the
   * person's / installation's `plan.view.quality` dial). A chosen rung sticks: the probe never lowers it (owner
   * 2026-10-10), it only offers the hint. */
  @state() private chosen: QualityMode | null = cachedOwnMode();
  /** The device's GPU class (webgl.ts detectGpuClass, read once per page): `auto` starts at realistic lite when capable. A test may
   * set it before the view is built. */
  @state() gpu: GpuClass = detectGpuClass();
  /** The installation's mode (plan.quality: auto | 2 | 1). */
  @state() private installMode: QualityMode | null = null;
  /** The `auto` mode's session fallback: the rung the probe lowered it to (null = none). */
  @state() private fallbackRung: Rung | null = asMode(readStore('session', FALLBACK_KEY)) as Rung | null;
  /** A chosen rung is slow on this device: the one-tap "switch to simpler" hint (never an automatic change). */
  @state() private perfHint: Rung | null = null;
  /** The walk guard's session flag (plan.view walk_guard): the rung the walk draws at after it ran under 24 fps. */
  @state() private walkDrop: Rung | null = asMode(readStore('session', WALK_GUARD_KEY)) as Rung | null;
  /** The person's look dials arrived (the mode default, the style, the furniture, ...). */
  @state() private dialsReady = false;
  /** CR-029 S2: the time of day - the site clock, or the slider (hour of the local day, 0..24) on a local date. */
  @state() private timeManual: { hour: number; ymd: [number, number, number] } | null = null;
  @state() private timeOpen = false;
  @state() private sunShown: { hour: number; band: string; elevation: number } | null = null;
  /** The site the sun uses (map/sun.ts resolveSite); the fallback until the server answered. Tests read `source`. */
  site: ResolvedSite = resolveSite(null);
  private clockTimer = 0;
  private themeObserver?: MutationObserver;
  /** K88 3D round 2: night mode (dark sky, a moon instead of the sun, the lit rooms glow) - the viewer's choice, stored. */
  @state() private night = readStore('local', NIGHT_KEY) === '1';
  @query('.stage') private stage!: HTMLDivElement;
  private view: SceneView | null = null;
  private ro?: ResizeObserver;
  private barRo?: ResizeObserver;
  private zoomRo?: ResizeObserver; // PLAN3D-FURNMERGE-2434
  /** The preset is applied once with the first description (the screen's choice), then only when the property changes:
   * a live state push replaces the description and must not snap the camera back. */
  private presetApplied = false;
  /** The description object last handed to the view (the first mount must not build it twice). */
  private applied: SceneDescription | null = null;
  /** The probe of level 2: when it started (s0), the first counter report after the warm-up (t0 / f0), the deadline, and
   * the last report (lt / lf) - each report closes one measured interval for the sustained-low watch. */
  private probe: { until: number; t0: number; f0: number; start: number; s0: number; lt: number; lf: number; watch: FpsWatch } | null = null;
  private probeTimer = 0;
  /** The probe ran (or is running) for this mount / level switch: a live state push never starts it again. */
  private probed = false;
  /** A probe asked for while the tab was hidden (the browser stops frames there: ~0 fps says nothing): runs on return. */
  private probePending = false;
  /** The thumbnails by level id, for the description they were drawn from (bounded by the listed levels). */
  private thumbs = new Map<string, string>();
  private thumbsFor: SceneDescription | null = null;
  private thumbsQuality: QualityLevel | null = null;
  /** The thumbnail pass scheduled for the levels the strip lists without a picture (drawn outside render(), then the
   * main frame is redrawn at once: the pass borrows the canvas corner). */
  private thumbPass = 0;
  private settingsAsked = false;
  private ownAsked = false;

  static styles = [css`
    :host {
      display: block;
      position: relative;
      inline-size: 100%;
      block-size: 100%;
      min-block-size: 240px;
      background: var(--sw-map-bg);
      --p3d-night-navy: #0f1729; /* COLOR-LITERAL-B-2480: the night bar / strip / room fill (one literal, two rules) */
      --p3d-chip-shade: rgba(17, 24, 39, 0.1); /* COLOR-LITERAL-B-2480: the shadow of the two HUD panels */
      direction: ltr;
      overflow: hidden;
      border-radius: inherit;
    }
    /* level 2: the sky-gradient backdrop behind the transparent canvas (the two map-sky tokens of the theme) */
    :host([data-quality='2']) {
      background: linear-gradient(180deg, var(--sw-map-sky) 0%, var(--sw-map-sky-horizon) 100%);
    }
    /* K88 night mode: a night sky whatever the theme (the dark theme's own sky tokens are its night) */
    :host([data-night]) {
      /* PLAN3D-POLISH-2430: a faint ground glow under the building (the stage's lower middle) so the outer walls' outline reads
         against the night sky; the sky stays dark at the edges */
      background: radial-gradient(ellipse 60% 42% at 50% 60%, rgba(86, 116, 178, 0.34) 0%, rgba(86, 116, 178, 0) 100%), var(--sw-map-stack-night);
    }
    /* the night sky is dark whatever the theme: the bar and the strip stand on its own opaque navy (a translucent backdrop showed the scene through the chips' row) */
    :host([data-night]) .bar,
    :host([data-night]) .strip {
      background: var(--p3d-night-navy);
      color: #dfe7f5;
    }
    /* CR-029 S1 / S2, level 3: the sky behind the canvas follows the sun and the style (the element sets the stops), the
       canvas carries the style's grade and the vignette (LOOK_SPEC section 1, G2) */
    :host([data-quality='3']) {
      background: linear-gradient(180deg, var(--sky-top, #cfdff2) 0%, var(--sky-hor, #eef3f9) 62%, var(--sky-bot, #d4d8dd) 100%);
    }
    /* PLAN3D-REALISM-2432: the studio backdrop - a dark sky gradient with a soft glow behind the model */
    :host([data-quality='3'][data-backdrop='studio']) {
      background: radial-gradient(ellipse 95% 85% at 50% 44%, var(--sky-hor, #3a4a63) 0%, var(--sky-top, #1b2536) 62%, var(--sky-bot, #0d121b) 100%);
    }
    :host([data-quality='3']) .stage canvas {
      filter: contrast(1.06) saturate(1.05);
    }
    :host([data-quality='3'][data-style='dark']) .stage canvas {
      filter: contrast(1.08);
    }
    .vignette {
      position: absolute;
      inset: 0;
      pointer-events: none;
      background: radial-gradient(ellipse at center, transparent 45%, rgba(20, 24, 32, 0.32) 100%);
    }
    :host([data-style='dark']) .vignette {
      background: radial-gradient(ellipse at center, transparent 45%, rgba(0, 0, 0, 0.4) 100%);
    }
    /* the top-end corner (map/hud-layout.ts): the pill, its picker and the walk's minimap start past a docked list of the host (--hud-end), and the
       host stacks its circuit buttons below them (this element reports what it keeps there: hud-corner) */
    .timepill {
      position: absolute;
      inset-block-start: ${HUD_EDGE}px;
      inset-inline-end: var(--hud-end, ${HUD_EDGE}px);
      z-index: var(--sw-z-map-ui);
      display: flex;
      align-items: center;
      gap: 4px;
      padding: 3px;
      border-radius: 999px;
      /* a HUD panel over the 3D canvas is opaque (owner 2026-10-13, styles/menu-surface.ts): the menu surface and the strong hairline, no blur */
      background: var(--sw-menu-surface);
      border: 1px solid var(--sw-border-strong);
      box-shadow: 0 8px 24px var(--p3d-chip-shade);
      direction: rtl;
    }
    .timepill button {
      font: inherit;
      border: 0;
      background: transparent;
      color: var(--sw-text);
      border-radius: 999px;
      padding: 4px 10px;
      cursor: pointer;
    }
    .timepill .tp .hh {
      font-size: 14px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      direction: ltr;
      display: inline-block;
    }
    .timepill .now {
      font-size: var(--sw-fs-xs);
      color: var(--sw-accent-text, var(--sw-accent));
    }
    .timepop {
      position: absolute;
      inset-block-start: ${HUD_PILL_ROW - 4}px;
      inset-inline-end: var(--hud-end, ${HUD_EDGE}px);
      /* a menu: it opens over whatever stands under the pill (the host's circuit buttons, the level bar, the floor strip) and above all of it */
      z-index: calc(var(--sw-z-map-ui) + 1);
      display: grid;
      gap: 6px;
      box-sizing: border-box;
      inline-size: min(280px, calc(100% - 24px));
      max-inline-size: calc(100% - var(--hud-end, ${HUD_EDGE}px) - ${HUD_EDGE}px);
      padding: 10px 12px;
      border-radius: 12px;
      /* the time-of-day picker (date + slider + presets) is a menu over the canvas: opaque, never see-through (owner 2026-10-13); the pill above it is opaque too (second report, same day) */
      background: var(--sw-menu-surface);
      border: 1px solid var(--sw-menu-border);
      box-shadow: 0 8px 24px var(--p3d-chip-shade);
      direction: rtl;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
    }
    .timepop input[type='range'] {
      inline-size: 100%;
      direction: ltr;
    }
    .timepop .row {
      display: flex;
      gap: 8px;
      align-items: center;
      justify-content: space-between;
    }
    .timepop input[type='date'] {
      font: inherit;
      border: 1px solid var(--sw-border-strong);
      border-radius: 8px;
      padding: 2px 6px;
      background: var(--sw-surface);
      color: var(--sw-text);
    }
    .timepop .muted {
      color: var(--sw-text-2);
    }
    /* the slow-device notice: under the host's level bar when that has a row of its own (--hud-hint-top, set by the floor map), and above the
       columns it may cross on a phone - a transient notice, with its own buttons, never hidden behind a chip */
    .pill.hint {
      inset-block-start: var(--hud-hint-top, 56px);
      z-index: calc(var(--sw-z-map-ui) + 1);
      display: flex;
      gap: 6px;
      align-items: center;
    }
    .pill.hint .x {
      border: 0;
      background: transparent;
      color: var(--sw-text-2);
      cursor: pointer;
      font: inherit;
    }
    .stage {
      position: absolute;
      inset: 0;
    }
    .stage canvas {
      inline-size: 100% !important;
      block-size: 100% !important;
    }
    .bar {
      position: absolute;
      inset-inline-start: 12px;
      inset-block-end: 12px;
      z-index: var(--sw-z-map-ui);
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
      max-inline-size: calc(100% - 24px);
      direction: rtl;
      /* the chips, the select and the export button float on the canvas with no box of their own: the shared controls read --sw-surface, so
         here it is the opaque menu surface, and their hover fill that surface washed 8 % towards the ink (an opaque mix of two tokens the glass
         screens bridge, so it is right in every skin, scheme and glass palette) - glass everywhere else (owner 2026-10-13). Tesla draws its
         chips and secondary buttons flat and transparent on the page: they take the fill from --hud-fill (skins/tesla.ts), so here too. */
      --sw-surface: var(--sw-menu-surface);
      --sw-surface-2: color-mix(in srgb, var(--sw-menu-surface) 92%, var(--sw-text));
      --hud-fill: var(--sw-menu-surface);
    }
    /* the selected chip's soft field (classic skin rule 1, AUDIT30-B-SHARED) is a translucent accent in the dark schemes: over the canvas it
       is the same tint laid on the opaque menu surface (an opaque mix), so the scene never shows through it (evidence-menu-opaque) */
    /* data-page-theme / data-page-skin: the page's data-theme / data-skin, mirrored on the host by PageLookController (SW-TOGGLE-LTR-2640) */
    :host([data-page-theme='dark']) .bar {
      --sw-accent-soft: color-mix(in srgb, var(--sw-accent) 20%, var(--sw-menu-surface));
    }
    /* RELEASE-2438-TRAIN: the light soft field is translucent too in every skin but classic (domus .14, tesla .10, crystal .12, bubble .14,
       soft .12 - the accent itself at that alpha), and since DOMUS-DEFAULT-2439 it is the default selected chip: the accent at the skin's
       own alpha laid on the opaque menu surface - the very colour the chip had over the menu, now opaque over the scene too. The light
       fields of classic and infra are already solid colours and stay as they are. */
    :host(:not([data-page-theme='dark']):not([data-page-skin='classic']):not([data-page-skin='infra'])) .bar {
      --sw-accent-soft: color-mix(in srgb, var(--sw-accent) var(--p3d-soft-alpha, 14%), var(--sw-menu-surface));
    }
    :host([data-page-skin='tesla']) .bar {
      --p3d-soft-alpha: 10%;
    }
    :host([data-page-skin='crystal']) .bar,
    :host([data-page-skin='soft']) .bar {
      --p3d-soft-alpha: 12%;
    }
    .bar select {
      font: inherit;
      font-size: var(--sw-fs-xs);
      border: 1px solid var(--sw-border-strong);
      border-radius: 999px;
      padding: 4px 8px;
      background: var(--sw-surface);
      color: var(--sw-text);
      max-inline-size: 160px;
    }
    .bar .sep {
      inline-size: 1px;
      block-size: 18px;
      background: var(--sw-border-strong);
    }
    /* the strip stands on the bar's side (inline-start of the RTL bar = the right edge), above it, growing upward:
       the host's floor buttons and level chips own the top edge, the note the other bottom corner */
    .strip {
      position: absolute;
      inset-inline-start: 12px;
      inset-block-end: max(52px, calc(20px + var(--bar-h, 0px)));
      z-index: var(--sw-z-map-ui);
      display: flex;
      flex-direction: column;
      gap: 6px;
      max-block-size: calc(100% - 120px);
      overflow: auto;
      direction: rtl;
    }
    .strip button {
      display: grid;
      gap: 2px;
      padding: 4px;
      inline-size: 96px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      background: var(--sw-menu-surface);
      color: var(--sw-text-2);
      font: inherit;
      font-size: var(--sw-fs-xs);
      cursor: pointer;
      box-shadow: var(--sw-shadow-1);
      text-align: center;
    }
    .strip button img {
      display: block;
      inline-size: 88px;
      block-size: 55px;
      object-fit: contain;
      border-radius: 4px;
      background: var(--sw-surface-3);
    }
    .strip button[aria-pressed='true'] {
      border-color: var(--sw-accent);
      color: var(--sw-accent-text);
      box-shadow: 0 0 0 1px var(--sw-accent);
    }
    .strip button span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .strip button .pic {
      position: relative;
    }
    /* the state dots (CR-006 1b): presence blue with the fade's opacity, an open opening red, a lit room warm - over the
       thumbnail's top-right corner (the strip is RTL: the inline start), never drawn into the cached picture */
    .strip button .dots {
      position: absolute;
      inset-block-start: 3px;
      inset-inline-start: 3px;
      display: flex;
      gap: 3px;
      pointer-events: none;
    }
    .strip button .dots i {
      display: block;
      inline-size: 8px;
      block-size: 8px;
      border-radius: 50%;
      box-shadow: 0 0 0 1.5px var(--sw-menu-surface);
    }
    .strip button .dots i[data-dot='presence'] {
      background: var(--sw-map-presence);
      opacity: var(--fade, 1);
    }
    .strip button .dots i[data-dot='open'] {
      background: var(--sw-danger);
    }
    .strip button .dots i[data-dot='lit'] {
      background: var(--sw-map-lit);
    }
    .overlay {
      position: absolute;
      inset: 0;
      pointer-events: none;
      overflow: hidden;
    }
    .chip,
    .lbl,
    .room {
      position: absolute;
      left: 0;
      top: 0;
      transform: translate(-50%, -50%);
      background: var(--sw-menu-surface);
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-pill);
      padding: 1px 7px;
      font: inherit;
      font-size: var(--sw-fs-xs);
      font-weight: 600;
      color: var(--sw-map-temp);
      box-shadow: var(--sw-shadow-1);
      direction: rtl;
      white-space: nowrap;
      display: none;
    }
    /* PLAN3D-POLISH-2430: a room's name plate - one step larger than the chips and the pills, the body ink on the opaque menu
       surface (readable in both themes, over the day and the night picture), never a target (a click goes to the room under it) */
    .room {
      padding: 2px 10px;
      font-size: var(--sw-fs-sm);
      font-weight: 600;
      color: var(--sw-text);
    }
    :host([data-night]:not([data-quality='3'])) .room {
      background: var(--p3d-night-navy);
      border-color: #33456b;
      color: #e8eefb;
    }
    /* an entity pill: its state token as the colour (stale / live / text-3), a click selects the entity as its
       sprite used to; the selected one carries the accent ring the 3D outline gives a box */
    .lbl {
      color: var(--lbl, var(--sw-text));
      pointer-events: auto;
      cursor: pointer;
    }
    .lbl[aria-pressed='true'] {
      border-color: var(--sw-accent);
      box-shadow: 0 0 0 1px var(--sw-accent);
    }
    /* the "+N" hint of the pill cap: the top start corner (the strip and the bar own the bottom) */
    .more {
      position: absolute;
      inset-inline-start: 12px;
      inset-block-start: 12px;
      background: var(--sw-menu-surface);
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-pill);
      padding: 1px 8px;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
      direction: rtl;
      white-space: nowrap;
    }
    .tip {
      position: absolute;
      z-index: var(--sw-z-map-ui);
      pointer-events: none;
      background: var(--sw-menu-surface);
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      padding: 3px 8px;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text);
      box-shadow: var(--sw-shadow-1);
      direction: rtl;
      white-space: nowrap;
      transform: translate(-50%, -140%);
    }
    .note {
      position: absolute;
      inset-inline-end: 12px;
      inset-block-end: 12px;
      z-index: var(--sw-z-map-ui);
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
      background: var(--sw-menu-surface);
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-pill);
      padding: 2px 8px;
      direction: rtl;
    }
    .note.fb {
      inset-block-end: 40px;
    }
    /* the bar wraps when it carries every mode chip: the notes stand above it, never over a chip */
    @media (min-width: 641px) {
      :host .note {
        inset-block-end: calc(18px + var(--bar-h, 0px));
      }
      :host .note.fb {
        inset-block-end: calc(46px + var(--bar-h, 0px));
      }
    }
    .spinner {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
      background: var(--sw-menu-surface);
    }
    .toast {
      position: absolute;
      inset-block-start: 12px;
      left: calc(50% + (var(--hud-end, ${HUD_EDGE}px) - ${HUD_EDGE}px) / 2); /* physical: centred whatever the direction - in the free band, past a docked list of the host */
      transform: translateX(-50%);
      z-index: var(--sw-z-map-ui);
      background: var(--sw-menu-surface);
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-pill);
      padding: 4px 12px;
      font-size: var(--sw-fs-xs);
      color: var(--sw-danger-text);
      box-shadow: var(--sw-shadow-1);
      direction: rtl;
    }
    .err {
      color: var(--sw-danger);
    }
    /* CR-029 S4, the walk: a crosshair, the minimap in the top start corner, one floating walk bar, short notes */
    .cross {
      position: absolute;
      left: 50%;
      top: 50%;
      inline-size: 12px;
      block-size: 12px;
      margin: -6px 0 0 -6px;
      border: 2px solid color-mix(in srgb, var(--sw-surface) 85%, transparent);
      border-radius: 50%;
      box-shadow: 0 0 0 1px color-mix(in srgb, var(--sw-text) 35%, transparent);
      pointer-events: none;
      transition: transform 120ms ease;
    }
    .cross[data-aim] {
      transform: scale(1.5);
      border-color: var(--sw-map-lit);
    }
    .aim {
      position: absolute;
      left: 50%;
      top: calc(50% + 18px);
      transform: translateX(-50%);
      pointer-events: none;
    }
    .minimap {
      position: absolute;
      inset-block-start: ${HUD_EDGE}px;
      inset-inline-start: var(--hud-end, ${HUD_EDGE}px);
      inline-size: ${HUD_MINIMAP}px;
      block-size: ${HUD_MINIMAP}px;
      border-radius: 10px;
      box-shadow: var(--sw-shadow-1);
      cursor: pointer;
      z-index: var(--sw-z-map-ui);
      touch-action: none;
    }
    .pill {
      position: absolute;
      left: calc(50% + (var(--hud-end, ${HUD_EDGE}px) - ${HUD_EDGE}px) / 2); /* the free band's centre: past a docked list of the host */
      transform: translateX(-50%);
      z-index: var(--sw-z-map-ui);
      background: var(--sw-menu-surface);
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-pill);
      padding: 4px 12px;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text);
      box-shadow: var(--sw-shadow-1);
      direction: rtl;
      white-space: nowrap;
    }
    /* the aim label hangs under the crosshair, which is the canvas's centre whatever a host list takes at the edge */
    .pill.aim {
      left: 50%;
    }
    .pill.walknote {
      inset-block-end: 64px;
    }
    .pill.walknote[data-tone='warn'] {
      color: var(--sw-danger-text);
    }
    .pill.cross-floor {
      inset-block-start: 12px;
      display: flex;
      gap: 8px;
      align-items: center;
    }
    /* the one button of the stair's prompt is a finger's target on a phone (S5-A): 44 px whatever the control scale says */
    .pill.cross-floor sw-button {
      --sw-ctl-h-lg: 44px;
    }
    :host([data-walk]) .bar,
    :host([data-walk]) .strip {
      display: none;
    }
    /* S5-A: a finger has no crosshair and no "Enter" hint; the stage is not selectable and a long press is the walk's, not a menu */
    :host([data-walk-touch]) .cross,
    :host([data-walk-touch]) .pill.aim {
      display: none;
    }
    :host([data-walk]) .stage {
      user-select: none;
      -webkit-user-select: none;
      -webkit-touch-callout: none;
    }
    @media (max-width: ${HUD_PHONE_MAX}px) {
      .minimap {
        inline-size: ${HUD_MINIMAP_PHONE}px;
        block-size: ${HUD_MINIMAP_PHONE}px;
      }
      /* above the bottom sheet's row */
      .pill.walknote {
        inset-block-end: 84px;
      }
    }
    @media (max-width: 640px) {
      .bar {
        inset-inline-start: 8px;
        inset-block-end: 8px;
        gap: 4px;
      }
      .note:not(.fb) {
        display: none;
      }
      .note.fb {
        inset-block-end: auto;
        inset-block-start: 8px;
        inset-inline-end: 8px;
      }
      /* the phone: a row of small thumbnails above the bar instead of a column up the side */
      .strip {
        inset-inline-start: 8px;
        inset-block-end: max(44px, calc(12px + var(--bar-h, 0px)));
        flex-direction: row;
        max-inline-size: calc(100% - 16px);
        max-block-size: none;
        gap: 4px;
      }
      .strip button {
        inline-size: 64px;
        padding: 3px;
      }
      .strip button img {
        inline-size: 56px;
        block-size: 35px;
      }
    }
    /* CR-029 S5-B, the wall display's bare view: the plan and nothing to operate (no bar, level strip, time pill, hints, tooltips) */
    :host([kiosk]) .bar,
    :host([kiosk]) .strip,
    :host([kiosk]) .timepill,
    :host([kiosk]) .timepop,
    :host([kiosk]) .note,
    :host([kiosk]) .pill,
    :host([kiosk]) .toast,
    :host([kiosk]) .tip {
      display: none;
    }
    :host([kiosk]) .stage,
    :host([kiosk]) .overlay {
      pointer-events: none;
    }
    :host([kiosk]) .spinner:not(.err) {
      display: none;
    }
    /* the idle still: the host's baked picture over the stopped view; it takes the wake touch, fades in and out, and is
       always laid out (hidden, not removed) so its picture is loaded before the view idles */
    .idle-still {
      position: absolute;
      inset: 0;
      z-index: calc(var(--sw-z-map-ui) + 2);
      visibility: hidden;
      opacity: 0;
      pointer-events: none;
      transition: opacity var(--sw-t-state) ease, visibility 0s linear var(--sw-t-state);
      background: var(--sw-map-bg);
    }
    .idle-still[data-on] {
      visibility: visible;
      opacity: 1;
      pointer-events: auto;
      transition: opacity var(--sw-t-state) ease;
    }
    @media (prefers-reduced-motion: reduce) {
      .idle-still,
      .idle-still[data-on] {
        transition: none;
      }
    }
  `, roomPillStyles, ZOOM_CSS];

  protected firstUpdated(): void {
    this.watchBar();
    this.init();
  }

  /** The bar wraps and grows on a phone (touch-sized controls): the thumbnail strip stands on top of it, so the bar's real
   * height goes to the strip as --bar-h (the strip never sits under a wrapped bar row). */
  private watchBar(): void {
    const bar = this.renderRoot.querySelector<HTMLElement>('.bar');
    if (!bar || typeof ResizeObserver === 'undefined') return;
    this.barRo?.disconnect();
    this.zoomRo?.disconnect();
    this.barRo = new ResizeObserver(() => {
      const h = Math.ceil(bar.getBoundingClientRect().height);
      if (h > 0) this.style.setProperty('--bar-h', `${h}px`);
      this.syncFrameInsets();
    });
    this.barRo.observe(bar);
    this.zoomRo?.disconnect();
    this.zoomRo = watchZoomRoom(this, bar); // PLAN3D-FURNMERGE-2434: the zoom group only where the bar's row leaves it room
  }

  /** PLAN3D-POLISH-2430: the stage edges the overview presets keep the building out of - the bar along the bottom (its measured
   * height), the host's floor buttons / level chips / notes along the top on a stage tall enough to have them, a margin elsewhere.
   * The wall display's bare view has no bar: only the margin. */
  private syncFrameInsets(): void {
    if (!this.view) return;
    const bare = this.kiosk;
    const bar = bare ? null : this.renderRoot.querySelector<HTMLElement>('.bar');
    const barH = bar ? Math.ceil(bar.getBoundingClientRect().height) : 0;
    const h = this.clientHeight;
    const top = !bare && h >= FRAME_TALL_STAGE_PX ? FRAME_TOP_PX : FRAME_MARGIN_PX;
    this.view.setFrameInsets({ top, right: FRAME_MARGIN_PX, bottom: barH ? barH + 12 + 4 : FRAME_MARGIN_PX, left: FRAME_MARGIN_PX });
  }

  connectedCallback(): void {
    super.connectedCallback();
    if (this.pauseGate.set('hidden', document.hidden)) this.toggleAttribute('data-paused', this.pauseGate.paused); // a view mounted in a background tab draws nothing until the tab is shown
    if (this.hasUpdated && !this.view) this.init(); // moved in the DOM: the canvas was disposed on the way out
    document.addEventListener('visibilitychange', this.onVisibility);
    this.lockStop ??= this.lockGate.attach();
    if (this.hasUpdated) this.setupIdle();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.lockStop?.();
    this.lockStop = null;
    this.disposeIdle();
    window.clearInterval(this.clockTimer);
    this.themeObserver?.disconnect();
    this.themeObserver = undefined;
    this.realisticNotified = null;
    this.cornerSent = undefined;
    this.ro?.disconnect();
    this.barRo?.disconnect();
    this.zoomRo?.disconnect();
    cancelAnimationFrame(this.thumbPass);
    this.thumbPass = 0;
    this.endProbe(false);
    this.probed = false;
    this.probePending = false;
    this.stopWalk(false);
    window.clearTimeout(this.walkNoteTimer);
    this.view?.dispose();
    this.view = null;
    this.applied = null;
    this.thumbs.clear();
    this.thumbsFor = null;
  }

  /** The mode in force: this browser's choice, else the person's / installation's dial (auto or a fixed rung). */
  get mode(): QualityMode {
    // this browser / the person's choice <- the plan.view dial when fixed <- the installation's plan.quality mode (auto / 2 / 1,
    // pilot/PLANMODE-sticky-quality) <- auto
    const dial = this.dialsReady && this.viewDials.quality !== 'auto' ? this.viewDials.quality : null;
    const host = asMode(this.qualityDefault);
    return this.qualityForce ?? this.chosen ?? dial ?? host ?? this.installMode ?? 'auto';
  }

  /** Where `auto` starts: realistic when the person's default view is realistic, else the installation's plan.quality. */
  private get autoStartRung(): Rung {
    // auto = full, dropping on a sustained low rate (the hotfix's rule); realistic when the person's default view is realistic;
    // realistic lite on a capable GPU (owner 2026-11-11, PLAN3D-POLISH-2430) - the probe still steps it down on a slow device
    return autoStart(this.viewDials.default_view, 2, this.gpu);
  }

  /** The rung that draws (quality-ladder.drawnRung): a chosen rung as it is; `auto` from its start, or its fallback. */
  get rung(): Rung {
    const r = drawnRung(this.mode, this.autoStartRung, this.fallbackRung);
    // the walk's own guard (dial walk_guard, a session flag apart from the auto fallback): lower only while walking
    const w = this.walkDrop;
    return this.walkState === 'on' && w && RUNGS.indexOf(w) > RUNGS.indexOf(r) ? w : r;
  }

  /** The level that draws (1 schematic, 2 full, 3 realistic / lite). */
  get quality(): QualityLevel {
    return rungLevel(this.rung);
  }

  /** The `auto` mode fell back this session (the note says so). */
  private get fallback(): boolean {
    return this.mode === 'auto' && this.fallbackRung !== null && this.rung === this.fallbackRung;
  }

  private init(): void {
    if (!this.ownAsked) {
      // the viewer's own mode as the server keeps it (another browser may have changed it); the cache already applies
      this.ownAsked = true;
      void loadOwnMode().then((own) => {
        if (own && own !== this.chosen) this.chosen = own;
      });
    }
    // the installation default when neither the viewer nor the host chose: one build at the right level, no rebuild
    // when the settings land (the cached settings answer at once; a first fetch takes the round trip)
    if (!this.settingsAsked) {
      this.settingsAsked = true;
      // the installation's level, the person's look dials and the site (latitude / longitude / zone for the sun, CR-029
      // S2: the home's location, an explicit override or the fallback - resolved by the server, owner 2026-10-11), read
      // once before the first build; unavailable or not answered within SETTINGS_WAIT_MS: the defaults
      const settings = withTimeout(productSettings().then((s) => s as unknown as Record<string, unknown>), SETTINGS_WAIT_MS, {} as Record<string, unknown>).catch(() => ({}) as Record<string, unknown>);
      const prefs = withTimeout(planViewPrefs().then((p) => ({ dials: p.effective, location: p.location as unknown })), SETTINGS_WAIT_MS, { dials: { ...DEFAULT_VIEW }, location: undefined as unknown })
        .catch(() => ({ dials: { ...DEFAULT_VIEW }, location: undefined as unknown }));
      void Promise.all([settings, prefs])
        .then(([s, p]) => {
          // the installation's mode; a settings answer without the key (the static demo) = schematic (the hotfix's rule)
          this.installMode = asMode(s['plan.quality']) ?? 'schematic';
          this.site = resolveSite(p.location, s['time.zone']);
          const d = p.dials;
          this.viewDials = { ...d, mouse_mode: this.lockGate.effectiveMode(d.mouse_mode) }; // pointer lock only where this page can have it
          this.shownBackdrop = this.backdrop ?? (d.backdrop === 'studio' ? 'studio' : 'sky'); // PLAN3D-REALISM2-2433: before the first build
          this.dialsReady = true;
        })
        .finally(() => { if (this.isConnected && !this.view) this.init(); });
      return;
    }
    try {
      this.view = new SceneView({
        mount: this.stage,
        color: (token) => getComputedStyle(this).getPropertyValue(`--sw-${token}`).trim() || '#888888',
        onSelect: (hit, x, y) => this.onViewSelect(hit, x, y),
        onHover: (hit, x, y) => this.setHover(hit, x, y),
        onFrame: (frames, fps) => {
          this.setAttribute('data-frames', String(frames));
          this.setAttribute('data-fps', String(fps));
          this.onProbeFrame(frames);
        },
        onDraw: () => this.layoutOverlays(),
        onAsset: () => this.setAttribute('data-real-pending', String(this.view?.realPending ?? 0)),
        quality: this.quality,
        night: this.night,
        real: this.realSettings(),
        dprCap: this.viewDials.dpr_cap, // with the construction, not after it: a view that starts at the realistic rung draws its first frame at the person's cap
        fit: 'content', // PLAN3D-POLISH-2430: the presets frame the drawn floor in the stage less its overlays (syncFrameInsets)
      });
      this.syncFrameInsets();
      this.toggleAttribute('data-night', this.night);
    } catch (err) {
      console.warn('sw-plan-3d: WebGL failed to start', err);
      this.error = WEBGL_UNAVAILABLE_HE;
      this.dispatchEvent(new CustomEvent<StillsFallbackDetail>('stills-fallback', { detail: { reason: 'webgl' }, bubbles: true, composed: true }));
      return;
    }
    this.view.setContinuous(this.continuous);
    this.view.setFocusRoom(this.focusRoom?.id ?? null); // STUDIO-ROOM-OCCLUDE: a room already focused when the view starts
    this.view.setPaused(this.pauseGate.paused); // a view built while the tab is hidden or the kiosk idles draws nothing yet
    this.view.setRealSettings({ motion: this.viewDials.motion }); // (the DPR cap went in with the construction above)
    this.applySun();
    this.startClock();
    this.watchTheme();
    this.notifyRealistic();
    this.ro = new ResizeObserver(() => { this.view?.resize(); this.syncFrameInsets(); });
    this.ro.observe(this);
    this.presetApplied = false;
    this.setAttribute('data-quality', String(this.quality));
    if (this.description) this.apply(this.description);
    this.ready = true;
    this.setAttribute('data-ready', '');
    this.setAttribute('data-selected', this.selectedId ?? '');
  }

  /** The DOM labels follow the description in the same update that renders it (no second Lit update per description).
   * Pills: only those on the shown level when a level filter is set (a lower level's pills would show through the
   * upper floor); above PILL_CAP of them at the overview only the selected, the hovered and the alerting ones (a state
   * token other than text-3: open, on, stale), the rest counted in a "+N" hint - hundreds of pills would be hundreds
   * of elements repositioned every frame. */
  protected willUpdate(changed: PropertyValues<this>): void {
    if (changed.has('backdrop')) this.shownBackdrop = this.backdrop ?? (this.viewDials.backdrop === 'studio' ? 'studio' : 'sky'); // PLAN3D-REALISM2-2433: the override, else the dial
    this.syncPillLayer(changed);
    if (!(changed.has('description') || changed.has('activeLevel') || changed.has('selectedId') || (changed as Map<string, unknown>).has('hover') || (changed as Map<string, unknown>).has('walkState') || changed.has('roomPills') || changed.has('pillPrefs') || (changed as Map<string, unknown>).has('pillNear'))) return;
    const parts = this.description?.parts ?? [];
    const chips = parts.filter((p) => p.kind === 'chip');
    // PLAN3D-POLISH-2430: the room and plan names are DOM plates too (the view draws no sprite for them in the live element): a
    // readable size at every zoom, RTL, the theme's tokens. With every level shown only the top level's (the one in view); none in the walk.
    const levels = this.description?.levels ?? [];
    const topLevel = levels.length ? levels.reduce((a, b) => (b.elevation_m > a.elevation_m ? b : a)).id : null;
    const rooms = this.walkState === 'on' ? [] : parts.filter((p) => p.kind === 'label' && (this.activeLevel ? p.level_id === this.activeLevel : !topLevel || p.level_id === topLevel || p.level_id === null));
    let pills = parts.filter((p) => p.kind === 'entity' && (!this.activeLevel || p.level_id === this.activeLevel));
    // PLAN3D-R28-UI-2433: a device of a pilled room is summarised by its room's pill (the near room's devices stand on their own);
    // the selected and the hovered device always keep their pill
    if (this.roomPills.length) pills = pills.filter((p) => p.userData.id === this.selectedId || p.userData.id === this.hover?.id || !this.pillLayer.summarised(p.userData.id));
    this.hiddenPills = 0;
    if (this.walkState === 'on') {
      // the walk shows no pill cloud at eye level (CR-029 section 4.6): only the selected and the hovered entity
      pills = pills.filter((p) => p.userData.id === this.selectedId || p.userData.id === this.hover?.id);
    } else if (pills.length > (this.quality === 3 && this.clientWidth > 0 && this.clientWidth < PHONE_STAGE_PX ? PILL_CAP_PHONE : PILL_CAP)) {
      const keep = pills.filter((p) => p.userData.id === this.selectedId || p.userData.id === this.hover?.id || p.color !== 'text-3');
      this.hiddenPills = pills.length - keep.length;
      pills = keep;
    }
    this.overlays = [...rooms, ...chips, ...pills];
    this.overlayById = new Map(this.overlays.map((p) => [p.id, p]));
  }

  protected updated(changed: PropertyValues<this>): void {
    this.overlayEls = null; // the render may have replaced label elements
    this.syncCorner();
    if (changed.has('sunAt')) this.toggleAttribute('data-sun-fixed', this.sunAt !== null);
    this.syncKiosk(changed);
    if (!this.view) return;
    const reframe = changed.has('frameKey') && changed.get('frameKey') !== undefined;
    if (reframe) this.presetApplied = false;
    // the walk went on to another floor (a stair's "continue"): it resumes there at the twin stair, once the new world arrives
    if (reframe && this.walkState === 'on') this.walkArrivedFrom = String(changed.get('frameKey') ?? '');
    if (changed.has('description') && this.description) this.apply(this.description);
    if (changed.has('description')) this.syncWalk();
    if (reframe && !this.presetApplied && this.applied) this.frame(); // the key changed without a new description object
    if (changed.has('selectedId') || changed.has('description')) {
      this.view.setSelected(this.selectedId);
      this.setAttribute('data-selected', this.selectedId ?? '');
    }
    if ((changed.has('preset') && changed.get('preset') !== undefined) || reframe) this.focusFrom = null; // PLAN3D-R28-UI-2433: a new framing is the pose to return to
    if (changed.has('preset') && changed.get('preset') !== undefined) this.applyPreset(this.preset);
    if (changed.has('focusRoom')) this.syncFocus();
    // the first update lists every initial property, `continuous` included: it must not stop a probe init() just
    // started (the probe restores the property's value when it ends)
    if (changed.has('continuous') && !this.probe) this.view.setContinuous(this.continuous);
    if (changed.has('sunAt')) this.applySun(); // the instant moved (the history cursor): the sun follows, no rebuild
    this.applyQuality(); // the choice, the installation default or a fallback changed: a no-op when the view already draws the level
    this.layoutOverlays(); // the label elements may be new (a state push): place them at once
  }

  /** Place every DOM label at its part's projected point (hidden behind the camera), matched by the part id it carries
   * (never by DOM order: Lit may reuse elements across a description change). Imperative: it runs per drawn frame while
   * the camera moves, without a Lit render. */
  /** PLAN3D-R28-UI-2433: hand the room pill layer what it draws (room-pill-view.ts). */
  private syncPillLayer(changed: PropertyValues<this>): void {
    const l = this.pillLayer;
    l.pills = this.roomPills;
    l.hidden = this.pillsHidden;
    l.tags = this.levelTags;
    l.prefs = this.pillPrefs;
    l.selected = this.focusRoom?.id ?? null;
    l.active = this.walkState !== 'on' && !this.kiosk;
    l.phoneW = PHONE_STAGE_PX;
    if (changed.has('roomPills') && l.pop && !this.roomPills.some((p) => p.id === l.pop)) l.closePop();
  }

  /** The orbit pose now (the iso preset draws through the orthographic camera, every other view through the perspective one). */
  private currentPose(): CameraPose | null {
    const v = this.view;
    if (!v) return null;
    const cam = this.preset === 'iso' ? v.ortho : v.persp;
    const t = v.controls.target;
    return { position: [cam.position.x, cam.position.y, cam.position.z], target: [t.x, t.y, t.z], zoom: cam.zoom };
  }

  private applyPose(p: CameraPose): void {
    const v = this.view;
    if (!v || this.walkState === 'on') return;
    const cam = this.preset === 'iso' ? v.ortho : v.persp;
    cam.position.set(p.position[0], p.position[1], p.position[2]);
    v.controls.target.set(p.target[0], p.target[1], p.target[2]);
    if (cam.zoom !== p.zoom) {
      cam.zoom = p.zoom;
      cam.updateProjectionMatrix();
    }
    v.controls.update();
  }

  /** PLAN3D-R28-UI-2433 (room.html): the room card opened - centre its room in the stage less the card, a little closer; closed -
   * back to the pose from before (unless a preset reframed in between). */
  private syncFocus(): void {
    const v = this.view;
    if (!v) return;
    v.setFocusRoom(this.focusRoom?.id ?? null); // STUDIO-ROOM-OCCLUDE: the walls between the eye and the focused room are cut away
    if (this.walkState === 'on') return;
    const motion = this.viewDials.motion !== false;
    const f = this.focusRoom;
    const from = this.currentPose();
    if (!from) return;
    if (!f) {
      if (this.focusFrom) this.focusMover.move(from, this.focusFrom, motion);
      this.focusFrom = null;
      return;
    }
    if (typeof this.preset !== 'string') return; // a camera's own view stays the camera's
    const iso = this.preset === 'iso';
    const cam = iso ? v.ortho : v.persp;
    cam.updateMatrixWorld();
    const e = cam.matrixWorld.elements;
    this.focusFrom ??= from;
    const to = focusPose(from, f.pos, f.extent, f.inset, { right: [e[0], e[1], e[2]], up: [e[4], e[5], e[6]], orthoHalfH: iso ? v.ortho.top : null, fov: v.persp.fov, stageW: this.clientWidth, stageH: this.clientHeight });
    this.focusMover.move(from, to, motion);
  }

  private layoutOverlays(): void {
    const view = this.view;
    if (view) this.pillLayer.layout(view, this.clientWidth, this.clientHeight); // PLAN3D-R28-UI-2433: the room pills and the level tags
    if (!view || !this.overlays.length) return;
    // PERF3D-295: the label elements are listed once per Lit render (updated() drops the list), projected in one batch (no box
    // read per point), and a style is written only when its value changed - a frame used to read the mount's box between label
    // writes (a forced style + layout pass per label) and rewrite every label's display and transform
    const els = (this.overlayEls ??= [...this.renderRoot.querySelectorAll<HTMLElement>('[data-3d-part]')].map((el) => ({ el, p: this.overlayById.get(el.getAttribute('data-3d-part') ?? '') ?? null })));
    const at = view.projectPoints(els.map(({ p }) => p?.position ?? ORIGIN));
    const shown: { el: HTMLElement; p: ScenePart; x: number; y: number }[] = [];
    els.forEach(({ el, p }, i) => {
      const pt = p ? at[i] : null;
      if (!p || !pt) {
        setStyle(el, 'display', 'none');
        return;
      }
      setStyle(el, 'display', 'block');
      shown.push({ el, p, x: Math.round(pt.x), y: Math.round(pt.y) });
    });
    // ST7-odd: two pills whose points project close together never cover one another - the upper one is raised to a stack
    // (pill-layout.ts). A pill's size is read once per text (one layout read for a new pill, none per frame).
    const boxes: PillBox[] = [];
    // PLAN3D-POLISH-2430: first the pills among themselves (as before: the lowest keeps its place); then the room plates stack
    // around everything already placed - the temperature chips on their points and the pills where the first pass put them - so a
    // room's name never covers its reading or a pill (the chips and the pills never move for a plate)
    const plates: PillBox[] = [];
    const fixedBoxes: PillBox[] = [];
    for (const s of shown) {
      const key = `${s.p.id}|${s.p.text ?? ''}`;
      let size = this.pillSizes.get(key);
      if (!size) {
        size = { w: s.el.offsetWidth, h: s.el.offsetHeight };
        if (size.w > 0 && size.h > 0) this.pillSizes.set(key, size);
      }
      if (s.p.kind === 'label') plates.push({ id: s.p.id, x: s.x, y: s.y + size.h / 2, w: size.w, h: size.h });
      else if (s.p.kind === 'chip') fixedBoxes.push({ id: s.p.id, x: s.x, y: s.y + size.h / 2, w: size.w, h: size.h });
      else boxes.push({ id: s.p.id, x: s.x, y: s.y - PILL_GAP_PX, w: size.w, h: size.h });
    }
    const raised = new Map<string, number>(boxes.length > 1 ? resolvePillOverlaps(boxes, PILL_STACK_GAP_PX) : []);
    if (plates.length) {
      const placedPills = boxes.map((b) => ({ ...b, y: b.y + (raised.get(b.id) ?? 0) }));
      const fixed = new Set([...fixedBoxes, ...placedPills].map((b) => b.id));
      for (const [id, up] of resolvePillOverlaps([...fixedBoxes, ...placedPills, ...plates], PILL_STACK_GAP_PX, fixed)) if (!fixed.has(id)) raised.set(id, up);
    }
    for (const { el, p, x, y } of shown) {
      // a chip / room plate is centred on its point (the room's centroid); a pill stands on its point, bottom edge a gap above it
      const up = Math.round(raised?.get(p.id) ?? 0);
      setStyle(el, 'transform', p.kind === 'chip' || p.kind === 'label' ? `translate(${x}px, ${y + up}px) translate(-50%, -50%)` : `translate(${x}px, ${y - PILL_GAP_PX + up}px) translate(-50%, -100%)`);
    }
  }
  /** The label elements of the last render with their parts (layoutOverlays; dropped by every update). */
  private overlayEls: { el: HTMLElement; p: ScenePart | null }[] | null = null;

  private apply(desc: SceneDescription): void {
    if (desc === this.applied) return;
    this.applied = desc;
    this.view?.setDescription(desc);
    this.setAttribute('data-parts', String(desc.parts.length));
    this.toggleAttribute('data-estimated', desc.estimated);
    if (!this.presetApplied) this.frame();
    this.view?.setSelected(this.selectedId);
    if ((probes(this.rung) || this.measuresLevel1()) && !this.probed) this.startProbe(); // once per mount: a live state push is not a new device
  }

  /** The realistic level's dials for the view (the rung, the style by the theme, the content, the cut). */
  private realSettings() {
    const d = this.viewDials;
    return {
      rung: this.rung === 'realistic' ? ('realistic' as const) : ('lite' as const), style: styleFor(this.themeForce ?? d.style, this.uiTheme()), furniture: d.furniture, textures: d.textures, sectionCut: d.section_cut, backdrop: this.shownBackdrop,
      floorFinish: d.floor_finish ?? DEFAULT_FLOOR_FINISH, reflections: this.reflectionsOn(),
      // PLAN3D-R32-ANSWERS-2438 (owner round 32): the low cut and the room state marks
      wallCut: d.wall_cut === 'mid' ? ('mid' as const) : ('low' as const),
      marks: { marks: d.room_marks ?? 'bar_edge', light: d.light_mark ?? 'bar', alarm: d.alarm_motion ?? 'pulse' },
    };
  }

  /** PLAN3D-R32-ANSWERS-2438 (owner Q-MAP-12 / Q-MAP-20): the floor reflections - off by the dial, and with `reflections_auto` off on
   * a weak GPU and after the frame probe found the realistic rung slow (the reflection is the first thing to go). */
  private reflectionsOn(): boolean {
    const d = this.viewDials;
    if (d.floor_reflections === false) return false;
    return !(d.reflections_auto !== false && (this.gpu === 'weak' || this.reflAutoOff));
  }

  private uiTheme(): 'light' | 'dark' {
    return this.themeForce ?? (document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');
  }

  /** The UI theme changed: the `auto` style follows it (a re-tint, no rebuild). */
  private watchTheme(): void {
    if (this.themeObserver || typeof MutationObserver === 'undefined') return;
    this.themeObserver = new MutationObserver(() => {
      this.minimapPalette = null; // the walk's minimap takes the new tokens
      this.view?.setRealSettings({ style: this.realSettings().style });
      this.applySun();
      this.requestUpdate();
    });
    this.themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }

  private realisticNotified: boolean | null = null;
  /** Tell the host whether the description should carry the realistic part (level 3 draws). */
  private notifyRealistic(): void {
    const on = this.quality === 3;
    if (on === this.realisticNotified) return;
    this.realisticNotified = on;
    this.dispatchEvent(new CustomEvent<RealisticChangeDetail>('realistic-change', { detail: { on }, bubbles: true, composed: true }));
  }

  /** The view follows the drawn rung; a rung above schematic starts the probe, schematic ends it. */
  private applyQuality(): void {
    const q = this.quality;
    const r = this.rung;
    this.setAttribute('data-quality', String(q));
    this.setAttribute('data-rung', r);
    this.setAttribute('data-quality-mode', this.mode);
    if (!this.view) return;
    const realRung = r === 'realistic' ? 'realistic' : 'lite';
    const same = this.view.getQuality() === q && (q !== 3 || this.view.getRealSettings().rung === realRung);
    this.view.setRealSettings({ rung: realRung });
    if (same) return;
    this.view.setQuality(q);
    this.thumbs.clear(); // the strip follows the materials of the level
    this.probed = false;
    this.notifyRealistic();
    this.applySun();
    if ((probes(r) || this.measuresLevel1()) && this.applied) this.startProbe();
    else this.endProbe(false);
    this.requestUpdate();
  }

  // ---- the time of day (CR-029 S2): the site clock, or the slider; the sun follows

  /** The instant the sun is drawn for: the host's fixed instant (ST7HIST), else the site clock now, or the slider's local
   * hour on its local date. */
  private sunInstant(): number {
    if (this.sunAt !== null && Number.isFinite(this.sunAt)) return this.sunAt;
    const t = this.timeManual;
    if (!t) {
      // PLAN3D-R32-ANSWERS-2438 (owner Q-MAP-14 a): a locked mood draws today's day / evening / night moment instead of now
      const mood = this.lockedMood();
      if (mood === 'auto') return Date.now();
      const today = siteLocal(Date.now(), this.site.zone);
      const ymd: [number, number, number] = [today.year, today.month, today.day];
      const key = `${mood}|${ymd.join('-')}|${this.site.zone}|${this.site.latitude}|${this.site.longitude}`;
      if (this.moodCache?.key !== key) this.moodCache = { key, at: moodInstant(mood, ymd, this.site.zone, this.site.latitude, this.site.longitude) };
      return this.moodCache.at;
    }
    return siteInstant(t.ymd[0], t.ymd[1], t.ymd[2], t.hour, this.site.zone);
  }

  /** The light's lock: the spread view's fixed light / dark look first (map.stack_backdrop), else the `light_mood` dial. */
  private lockedMood(): LightMood {
    if (this.stackDark) return 'night';
    if (this.stackLight) return 'day';
    const m = this.viewDials.light_mood;
    return m === 'day' || m === 'evening' || m === 'night' ? m : 'auto';
  }

  private applySun(): void {
    const view = this.view;
    if (!view) return;
    const utcMs = this.sunInstant();
    view.setSun({ utcMs, latitude: this.site.latitude, longitude: this.site.longitude });
    const st = view.sunState();
    if (this.quality === 3 && st) {
      const l = siteLocal(utcMs, this.site.zone);
      this.sunShown = { hour: l.hour + l.minute / 60, band: timeBand(st.elevation), elevation: Math.round(st.elevation) };
      const [top, hor, bot] = view.skyBackdrop();
      this.style.setProperty('--sky-top', top);
      this.style.setProperty('--sky-hor', hor);
      this.style.setProperty('--sky-bot', bot);
      this.setAttribute('data-sun-elevation', String(Math.round(st.elevation)));
      this.setAttribute('data-style', view.getRealSettings().style);
    } else this.sunShown = null;
  }

  /** Apply a site location (the server's `location`, map/sun.ts resolveSite) and redraw the sun; the north stays the floor's. */
  setSite(location: unknown): void {
    this.site = resolveSite(location, this.site.zone);
    this.applySun();
    this.requestUpdate();
  }

  private startClock(): void {
    window.clearInterval(this.clockTimer);
    if (this.viewDials.time_source === 'manual' && !this.timeManual) this.setTimeHour(siteLocal(Date.now(), this.site.zone).hour);
    this.clockTimer = window.setInterval(() => { if (!this.timeManual && this.sunAt === null && this.quality === 3) this.applySun(); }, CLOCK_TICK_MS);
  }

  /** The slider: a local hour (0..24) on the shown date (today by the site clock unless a date was picked). */
  setTimeHour(hour: number): void {
    const today = siteLocal(Date.now(), this.site.zone);
    const ymd = this.timeManual?.ymd ?? ([today.year, today.month, today.day] as [number, number, number]);
    this.timeManual = { hour: Math.max(0, Math.min(24, hour)), ymd };
    this.applySun();
  }

  private setTimeDate(v: string): void {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
    if (!m) return;
    const hour = this.timeManual?.hour ?? this.sunShown?.hour ?? 12;
    this.timeManual = { hour, ymd: [Number(m[1]), Number(m[2]), Number(m[3])] };
    this.applySun();
  }

  /** "עכשיו": back to the site clock. */
  timeNow(): void {
    this.timeManual = null;
    this.applySun();
  }

  /** K88: night mode on / off for this browser (stored); the strip's thumbnails follow. */
  setNight(on: boolean): void {
    if (on === this.night) return;
    this.night = on;
    writeStore('local', NIGHT_KEY, on ? '1' : null);
    this.toggleAttribute('data-night', on);
    this.view?.setNight(on);
    this.thumbs.clear();
    this.requestUpdate();
  }

  get isNight(): boolean {
    return this.night;
  }

  /** The viewer's choice (the chips; legacy levels 1 / 2 = schematic / full). */
  setQuality(q: QualityLevel): void {
    this.setMode(levelRung(q));
  }

  /** The viewer's own mode (a chip, or the hint's one tap; the settings row writes the same /me/prefs key): remembered in
   * this browser and on the server (api/plan-quality.ts), kept across reloads. A new choice clears the session's fallback,
   * the walk guard and the hint and measures afresh; a chosen rung is never lowered automatically (owner 2026-10-10).
   * `auto` on a device already measured slow (the hint showed) starts at the hint's rung at once. */
  setMode(m: QualityMode): void {
    const measuredSlow = this.perfHint;
    this.chosen = m;
    void saveOwnMode(m);
    this.fallbackRung = null;
    this.perfHint = null;
    this.walkDrop = null;
    writeStore('session', FALLBACK_KEY, null);
    writeStore('session', WALK_GUARD_KEY, null);
    this.probed = false;
    if (m === 'auto' && measuredSlow) {
      this.fallbackRung = measuredSlow;
      writeStore('session', FALLBACK_KEY, storedMode(measuredSlow));
    }
  }

  // ---- the frame budget probe: continuous frames for PROBE_MS; a sustained low rate decides (quality-mode.ts FpsWatch)

  private startProbe(): void {
    this.endProbe(false);
    this.probed = true;
    if (!this.view || this.minFps <= 0) return;
    if (document.hidden || this.pauseGate.paused) {
      this.probePending = true; // a background tab (or an idle kiosk) draws no frames: measure when it comes back
      return;
    }
    this.probePending = false;
    const now = performance.now();
    this.probe = { until: 0, t0: 0, f0: 0, start: Number(this.getAttribute('data-frames') ?? 0), s0: now, lt: 0, lf: 0, watch: new FpsWatch(this.minFps, recoverFps(this.minFps), PROBE_MS) };
    this.view.setContinuous(true);
    this.probeTimer = window.setTimeout(() => this.endProbe(true), PROBE_FIRST_FRAME_MS);
  }

  private onProbeFrame(frames: number): void {
    const p = this.probe;
    if (!p) return;
    if (document.hidden) {
      this.endProbe(false); // the tab went to the background mid-probe: nothing measured, again on return
      this.probePending = true;
      return;
    }
    const now = performance.now();
    if (!p.t0) {
      if (frames - p.start < PROBE_WARM_FRAMES) return; // still warming up: the first-frame timer keeps watch
      p.t0 = p.lt = now;
      p.f0 = p.lf = frames;
      p.until = now + PROBE_MS;
      window.clearTimeout(this.probeTimer);
      this.probeTimer = window.setTimeout(() => this.endProbe(true), PROBE_FALLBACK_MS);
      return;
    }
    // one measured interval since the last report: low for PROBE_MS on end decides; a good one clears the streak
    const low = p.watch.sample(((frames - p.lf) * 1000) / Math.max(1, now - p.lt), p.lt, now);
    p.lt = now;
    p.lf = frames;
    if (!low && now < p.until) return;
    this.setAttribute('data-probe-fps', String(Math.round(((frames - p.f0) * 1000) / Math.max(1, now - p.t0))));
    this.endProbe(false);
    if (low) this.onLowFps();
  }

  /** Stop measuring; `decide` reads the counters one last time (the timer's path when no report landed in time). */
  private endProbe(decide: boolean): void {
    window.clearTimeout(this.probeTimer);
    this.probeTimer = 0;
    const p = this.probe;
    this.probe = null;
    this.view?.setContinuous(this.continuous);
    if (decide && p && document.hidden) {
      this.probePending = true; // the timer fired in a background tab: no verdict
      return;
    }
    if (decide && p) {
      // the timer's path: no report landed in time - the last interval is what did draw since the last report (nothing
      // at all since the start: 0 over the whole wait, which is sustained by itself)
      const frames = Number(this.getAttribute('data-frames') ?? 0);
      const now = performance.now();
      const fps = p.t0 ? ((frames - p.f0) * 1000) / Math.max(1, now - p.t0) : 0;
      this.setAttribute('data-probe-fps', String(Math.round(fps)));
      const low = p.t0 ? p.watch.sample(((frames - p.lf) * 1000) / Math.max(1, now - p.lt), p.lt, now) : p.watch.sample(0, p.s0, now);
      if (low) this.onLowFps();
    }
  }

  /** A sustained low rate (quality-mode.ts FpsWatch, with its hysteresis band): `auto` lowers one rung for the session (the
   * note says so); a chosen rung stays and only offers the one-tap hint to the rung below (quality-ladder.probeVerdict).
   * Below schematic the S3 stills take over (stills-fallback). */
  private onLowFps(): void {
    // PLAN3D-R32-ANSWERS-2438 (owner Q-MAP-20): the floor reflections go first - off for the session, then measure again; a rung is
    // lowered (auto) or offered (a chosen rung) only when the frame rate is still low without them. The state marks never go.
    if (this.rung === 'realistic' && this.viewDials.reflections_auto !== false && this.reflectionsOn()) {
      this.reflAutoOff = true;
      this.setAttribute('data-reflections-auto-off', '');
      this.view?.setRealSettings({ reflections: false });
      queueMicrotask(() => { if (this.isConnected && this.view) this.startProbe(); });
      return;
    }
    const down = nextDown(this.rung);
    if (!down) {
      // CR-029 S3: schematic missed the budget again after the fallback, with a still set ready: the host may swap to stills
      if (this.measuresLevel1()) this.dispatchEvent(new CustomEvent<StillsFallbackDetail>('stills-fallback', { detail: { reason: 'fps' }, bubbles: true, composed: true }));
      return;
    }
    if (this.mode === 'auto') {
      this.fallbackRung = down;
      writeStore('session', FALLBACK_KEY, storedMode(down));
    } else this.perfHint = down;
  }

  private onVisibility = (): void => {
    this.kioskIdle?.setVisible(!document.hidden);
    this.setPause('hidden', document.hidden); // a hidden tab draws no frames (CR-029 S5-B); shown again, one frame catches up
    if (document.hidden) {
      if (this.probe) {
        this.endProbe(false);
        this.probePending = true;
      }
    } else if (this.probePending && (probes(this.rung) || this.measuresLevel1()) && this.view) this.startProbe();
  };

  // ---- the kiosk (CR-029 S5-B): idle -> the slotted still and no frames; hidden tab -> no frames; pointer lock only where allowed

  /** The props that drive the kiosk changed: the idle time, the plan-change signature, the walk (a hold: it draws on purpose). */
  private syncKiosk(changed: PropertyValues<this>): void {
    // PLAN3D-R32-ANSWERS-2438: the spread view's light / dark lock moves the sun
    if ((changed.has('stackDark') && changed.get('stackDark') !== undefined) || (changed.has('stackLight') && changed.get('stackLight') !== undefined)) this.applySun();
    if (changed.has('idleS')) this.setupIdle();
    if (changed.has('themeForce')) this.minimapPalette = null;
    if (changed.has('themeForce') && changed.get('themeForce') !== undefined && this.view) {
      this.view.setRealSettings({ style: this.realSettings().style }); // the page's theme observer does the same when the scheme flips
      this.applySun();
    }
    if (changed.has('shownBackdrop') && changed.get('shownBackdrop') !== undefined && this.view) {
      this.view.setRealSettings({ backdrop: this.shownBackdrop }); // PLAN3D-REALISM-2432
      this.applySun();
    }
    if (changed.has('changeKey') && changed.get('changeKey') !== undefined) this.kioskIdle?.change();
    if ((changed as Map<string, unknown>).has('walkState')) this.kioskIdle?.hold('walk', this.walkState !== 'off');
  }

  private setupIdle(): void {
    const s = this.idleS;
    if (!(s > 0)) {
      this.disposeIdle();
      return;
    }
    if (this.kioskIdle) {
      this.kioskIdle.setIdleS(s);
      return;
    }
    this.kioskIdle = new KioskIdle({ idleS: s, onChange: (phase, reason) => this.onIdlePhase(phase === 'idle', reason) });
    for (const t of ACTIVITY_EVENTS) window.addEventListener(t, this.onActivity, { capture: true, passive: true });
    if (this.walkState !== 'off') this.kioskIdle.hold('walk', true);
  }

  private disposeIdle(): void {
    if (!this.kioskIdle) return;
    this.kioskIdle.dispose();
    this.kioskIdle = null;
    for (const t of ACTIVITY_EVENTS) window.removeEventListener(t, this.onActivity, { capture: true });
    if (this.idle) this.onIdlePhase(false, 'config');
  }

  /** Idle: the still takes the screen and the frame loop stops. Awake: the loop resumes with one frame and the still fades out. */
  private onIdlePhase(idle: boolean, reason: IdleReason): void {
    this.idle = idle;
    this.toggleAttribute('data-idle', idle);
    this.setPause('idle', idle);
    this.dispatchEvent(new CustomEvent<KioskIdleDetail>('kiosk-idle', { detail: { idle, reason }, bubbles: true, composed: true }));
  }

  private setPause(reason: 'hidden' | 'idle', on: boolean): void {
    if (this.pauseGate.set(reason, on)) this.applyPause();
  }

  /** The loop follows the gate. Paused mid-probe: nothing was measured, so the probe runs again on resume. */
  private applyPause(): void {
    const paused = this.pauseGate.paused;
    if (paused && this.probe) {
      this.endProbe(false);
      this.probePending = true;
    }
    this.view?.setPaused(paused);
    this.toggleAttribute('data-paused', paused);
    if (!paused) {
      this.requestUpdate(); // the strip may owe thumbnails that were skipped while paused
      if (this.probePending && this.view && (probes(this.rung) || this.measuresLevel1())) this.startProbe();
    }
  }

  private onIdleSlot = (e: Event): void => {
    this.hasIdleStill = (e.target as HTMLSlotElement).assignedElements().length > 0;
  };

  /** A request for pointer lock was refused here (the embedding frame, the browser): the walk goes on with drag, and says so once. */
  private onLockRefused(): void {
    this.viewDials = { ...this.viewDials, mouse_mode: 'drag' };
    this.walk?.setMouseMode('drag');
    if (this.walkState === 'on') this.walkMessage(LOCK_REFUSED_HE, 'info');
  }

  /** CR-029 S3: schematic is measured once more only after the `auto` fallback reached it and only when a still set could
   * take over (a miss fires `stills-fallback`; without stills the ladder ends at schematic, exactly as before). */
  private measuresLevel1(): boolean {
    return this.fallback && this.stillsAvailable && this.rung === 'schematic';
  }

  /** Frame the current description with the screen's preset; a camera preset whose camera is not in this description
   * (another floor's camera) frames the isometric overview instead of leaving the previous floor's view. */
  private frame(): void {
    this.presetApplied = true;
    if (this.view?.setPreset(this.preset)) this.setAttribute('data-preset', typeof this.preset === 'string' ? this.preset : 'camera');
    else if (this.view?.setPreset('iso')) this.setAttribute('data-preset', 'iso');
  }

  /** data-preset follows only a preset that took effect (an unknown camera id leaves the view and the attribute). */
  private applyPreset(p: ScenePreset): void {
    if (this.view?.setPreset(p)) this.setAttribute('data-preset', typeof p === 'string' ? p : 'camera');
  }

  private pickPreset(p: ScenePreset): void {
    this.preset = p;
    this.applyPreset(p);
  }

  private labelOf(hit: SceneHit): string {
    return this.labels[hit.id] ?? KIND_HE[hit.kind] ?? hit.id;
  }

  private emitSelect(hit: SceneHit | null): void {
    this.dispatchEvent(new CustomEvent<PartSelectDetail>('part-select', { detail: { id: hit?.id ?? null, kind: hit?.kind ?? null }, bubbles: true, composed: true }));
  }

  private setHover(hit: SceneHit | null, x: number, y: number): void {
    this.hover = hit ? { id: hit.id, kind: hit.kind, label: this.labelOf(hit), x, y } : null;
    this.dispatchEvent(new CustomEvent<PartHoverDetail | null>('part-hover', { detail: this.hover, bubbles: true, composed: true }));
  }

  private pickLevel(id: string): void {
    const next = this.activeLevel === id ? null : id; // the shown level again: every level
    this.dispatchEvent(new CustomEvent<LevelSelectDetail>('level-select', { detail: { id: next }, bubbles: true, composed: true }));
  }

  // ---- the eye-level walk (CR-029 S4): a WalkSession drives the eye; the description carries the walk world

  /** CR-029 S5-A: how long each stop of the saved positions' route shows (ms; 0 = the default, 4 s). */
  @property({ type: Number }) routeDwellMs = 0;
  /** CR-029 S5-A: the touch walk's glue (walk-touch-ui.ts): taps, long presses, the route, the minimap under a finger. */
  private ui = new WalkTouchUi({
    view: () => this.view,
    walk: () => this.walk,
    hud: () => this.renderRoot.querySelector<SwWalkHud>('sw-walk-hud'),
    world: () => this.description?.walk ?? null,
    minimap: () => this.minimapFrame,
    select: (hit) => this.emitSelect(hit),
    message: (text, tone) => this.walkMessage(text, tone),
    touching: (on) => {
      this.toggleAttribute('data-walk-touch', on);
      if (on) this.walkAim = null;
    },
  });

  /** CR-029 S5-A: play the saved positions as a route, `routeDwellMs` each (the walk bar's play button does the same; the kiosk's
   * idle route calls it). False without a walk or without two saved positions. A touch, a key or a click stops it. */
  playRoute(): boolean {
    return this.walk?.playRoute() ?? false;
  }

  stopRoute(): void {
    this.walk?.cancelRoute();
  }

  get routePlaying(): boolean {
    return this.walk?.routePlaying ?? false;
  }

  /** "סיור": walk now when the description already carries the walk world, else ask the host for one (`walk-change`). */
  requestWalk(): void {
    if (this.walkState !== 'off' || !this.view) return;
    this.walkState = 'requested';
    if (this.description?.walk) this.startWalk();
    else this.dispatchEvent(new CustomEvent<WalkChangeDetail>('walk-change', { detail: { on: true }, bubbles: true, composed: true }));
  }

  /** A new description: the walk starts when its world arrived, follows a new world (a door opened, a level filter), and
   * ends when the host stopped sending one. */
  private syncWalk(): void {
    const world = this.description?.walk;
    if (this.walkState === 'requested' && world) this.startWalk();
    else if (this.walkState === 'on') {
      if (!world) this.stopWalk(true);
      else if (this.walkArrivedFrom !== null && world !== this.walk?.ctrl.world) {
        const from = this.walkArrivedFrom;
        this.walkArrivedFrom = null;
        this.startWalk(twinStart(world, from) ?? undefined);
      } else this.walk?.setWorld(world);
    }
  }

  get walking(): boolean {
    return this.walkState === 'on';
  }

  /** The walk's controller (tests drive it: a scripted walk in the browser must equal the node model). */
  get walkController(): WalkSession['ctrl'] | null {
    return this.walk?.ctrl ?? null;
  }

  private walkFov(): number {
    const portrait = this.clientHeight > this.clientWidth * 1.15;
    if (portrait) return WALK_FOV.portrait;
    const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    return touch ? WALK_FOV.touch : WALK_FOV.desktop;
  }

  /** Start the walk at `start` (default: the world's default start). */
  startWalk(start?: WalkStart): void {
    const world = this.description?.walk;
    const view = this.view;
    if (!world || !view) {
      this.walkState = 'off';
      return;
    }
    this.walk?.dispose();
    this.minimapPalette = null;
    const first = start ?? world.starts.find((s) => s.id === world.defaultStart) ?? world.starts[0] ?? null;
    const fov = this.walkFov();
    this.walk = new WalkSession(world, {
      canvas: view.renderer.domElement,
      onPose: () => this.onWalkPose(),
      onEvents: (e) => this.onWalkEvents(e),
      onExit: () => this.stopWalk(true),
      onAct: () => this.walkAct(),
      onLowFps: () => this.onWalkLowFps(),
      ...this.ui.hooks(),
    }, { eye_m: this.viewDials.eye_m, mouseMode: this.viewDials.mouse_mode, start: first, fov, ease: this.viewDials.motion, fadeMs: this.viewDials.motion ? undefined : 0, routeDwellMs: this.routeDwellMs || undefined });
    view.enterWalk(this.walkCameraPose(), fov, this.viewDials.motion ? WALK_ENTRY_MS : 0);
    this.endProbe(false); // the walk keeps its own frame floor (section 3.4)
    this.walkState = 'on';
    this.crossFloor = null;
    this.setAttribute('data-walk', '');
    this.setAttribute('data-walk-level', this.walk.ctrl.level);
    void this.updateComplete.then(() => this.onWalkPose(true));
  }

  /** Leave the walk (Esc, the exit button, a host that stopped sending the world); `notify` tells the host. */
  stopWalk(notify: boolean): void {
    if (this.walkState === 'off') return;
    this.walk?.dispose();
    this.walk = null;
    this.view?.exitWalk();
    this.walkState = 'off';
    this.walkShown = null;
    this.walkAim = null;
    this.crossFloor = null;
    this.minimapFrame = null;
    this.minimapPalette = null;
    this.ui.reset();
    this.removeAttribute('data-walk');
    this.removeAttribute('data-walk-pos');
    this.removeAttribute('data-walk-level');
    if (notify) this.dispatchEvent(new CustomEvent<WalkChangeDetail>('walk-change', { detail: { on: false }, bubbles: true, composed: true }));
  }

  private walkCameraPose(): { x: number; y: number; z: number; heading_deg: number; pitch_deg: number } {
    const p = this.walk!.ctrl.pose();
    return { x: p.x, y: p.y, z: p.z, heading_deg: p.heading_deg, pitch_deg: p.pitch_deg };
  }

  private onWalkPose(force = false): void {
    const w = this.walk;
    const view = this.view;
    if (!w || !view) return;
    const p = w.ctrl.pose();
    view.setWalkPose(p);
    this.drawWalkMinimap();
    this.ui.updateTarget();
    this.setAttribute('data-walk-pos', `${p.x.toFixed(2)},${p.z.toFixed(2)},${p.heading_deg.toFixed(1)}`);
    const now = performance.now();
    if (force || now - this.walkShownAt > 120) {
      this.walkShownAt = now;
      this.walkShown = { x: p.x, z: p.z, heading: Math.round(p.heading_deg), level: p.level };
    }
    if ((force || now - this.walkAimAt > 150) && !this.ui.touch) {
      this.walkAimAt = now;
      requestAnimationFrame(() => {
        if (!this.walk || !this.view) return;
        const hit = this.view.pickCentre(WALK_ACT_M);
        const aim = hit && ['entity', 'camera', 'object', 'opening'].includes(hit.kind) ? hit : null;
        if (aim?.partId !== this.walkAim?.partId) this.walkAim = aim;
      });
    }
  }

  private onWalkEvents(events: WalkEvent[]): void {
    for (const e of events) {
      if (e.type === 'level') {
        this.setAttribute('data-walk-level', e.level);
        // the 2D, the strip and the chips follow the level only when a level is shown on its own (all levels: they agree)
        if (this.activeLevel !== null && this.activeLevel !== e.level) this.dispatchEvent(new CustomEvent<LevelSelectDetail>('level-select', { detail: { id: e.level }, bubbles: true, composed: true }));
      } else if (e.type === 'cross-floor') this.crossFloor = e.floor;
      else if (e.type === 'blocked') this.walkMessage(tr('הדלת {state}', { state: DOOR_STATE_HE[e.door.state] }), 'warn');
      else if (e.type === 'edge') this.walkMessage(tr('קצה התוכנית'), 'info');
      else if (e.type === 'path-blocked') this.walkMessage(t('walk.noWay'), 'warn');
      else if (e.type === 'room') {
        // LOOK_SPEC section 3: the room's daylight factor drives the walk's interior fill (level 3)
        this.view?.setInterior(e.room ? this.description?.real?.rooms[e.room.id]?.daylight ?? null : null);
        if (e.room?.name) this.walkMessage(e.room.name, 'info');
      }
    }
  }

  private walkMessage(text: string, tone: 'info' | 'warn'): void {
    this.walkNote = { text, tone };
    window.clearTimeout(this.walkNoteTimer);
    this.walkNoteTimer = window.setTimeout(() => (this.walkNote = null), WALK_TOAST_MS);
  }

  /** Enter: the device under the crosshair opens its card (the existing action path; the walk adds none). */
  private walkAct(): void {
    const hit = this.view?.pickCentre(WALK_ACT_M) ?? null;
    if (hit) this.emitSelect(hit);
  }

  /** The walk ran under its floor (24 fps, section 3.4): with the walk guard (plan.view walk_guard, on by default) the walk
   * draws one rung lower for the session - its own flag, never the auto fallback, never stills; guard off: the hint only. */
  private onWalkLowFps(): void {
    const down = nextDown(this.rung);
    if (!down) return;
    if (this.viewDials.walk_guard) {
      this.walkDrop = down;
      writeStore('session', WALK_GUARD_KEY, storedMode(down));
      this.walkMessage(tr('הסיור עבר ל{rung} — קצב הפריימים היה נמוך', { rung: RUNG_HE[down] }), 'info');
    } else this.perfHint = down;
  }
  /** A click on the view: in the walk a device opens its card and the floor is a walk there (tap-to-walk); in pointer lock
   * the click acts on the crosshair. Outside the walk: the existing selection. */
  private onViewSelect(hit: SceneHit | null, x?: number, y?: number): void {
    const w = this.walk;
    if (this.walkState !== 'on' || !w) {
      this.emitSelect(hit);
      return;
    }
    if (w.pointerLocked) {
      const aim = this.view?.pickCentre(WALK_ACT_M) ?? null;
      if (aim) this.emitSelect(aim);
      return;
    }
    if (hit && hit.kind !== 'zone') {
      this.emitSelect(hit);
      return;
    }
    if (x === undefined || y === undefined) return;
    const pt = this.view?.floorPoint(x, y, w.ctrl.pose().ground);
    if (pt && !w.walkTo(pt[0], pt[1])) this.walkMessage(tr('אין דרך פתוחה לשם'), 'warn');
  }

  private drawWalkMinimap(): void {
    const cv = this.renderRoot.querySelector<HTMLCanvasElement>('canvas.minimap');
    const w = this.walk;
    const world = this.description?.walk;
    if (!cv || !w || !world) return;
    const size = cv.clientWidth || 160;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(size * dpr)) {
      cv.width = Math.round(size * dpr);
      cv.height = Math.round(size * dpr);
    }
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.minimapFrame = drawMinimap(ctx, world, w.ctrl.pose(), w.ctrl.path, size, (this.minimapPalette ??= this.readMinimapPalette()));
  }

  /** The minimap's colours from the theme tokens, read once per walk and theme (PERF3D-295: they were read from the computed
   * style on every pose - every frame of a walk - which forces a style pass after the frame's own attribute writes). */
  private minimapPalette: Parameters<typeof drawMinimap>[5] | null = null;
  private readMinimapPalette(): Parameters<typeof drawMinimap>[5] {
    const css = getComputedStyle(this);
    const tok = (t: string, fallback: string): string => css.getPropertyValue(`--sw-${t}`).trim() || fallback;
    const accent = tok('accent', '#2767ed');
    return {
      bg: tok('surface-solid', '#ffffff'), wall: tok('map-structure', '#56617a'), low: tok('map-wall', '#9aa3b5'), window: tok('map-glass', '#7fb2ff'),
      doorOpen: tok('live', '#22c55e'), doorClosed: tok('danger', '#ef4444'), object: tok('text-3', '#9aa3b5'), stair: tok('text-2', '#6b7f99'),
      room: withAlpha(accent, 0.07), path: tok('live', '#22c55e'), me: accent, meRing: withAlpha(accent, 0.25),
    };
  }

  private renderWalk() {
    if (this.walkState !== 'on' || !this.walk) return nothing;
    return html`
      <canvas class="minimap" data-walk-minimap role="img" aria-label=${tr('מפה קטנה של המפלס; לחיצה מעבירה לנקודה')}
        @pointerdown=${(e: PointerEvent) => this.ui.minimapDown(e)} @pointermove=${(e: PointerEvent) => this.ui.minimapMove(e)}
        @pointerup=${(e: PointerEvent) => this.ui.minimapUp(e)} @pointercancel=${(e: PointerEvent) => this.ui.minimapUp(e)}></canvas>
      <span class="cross" ?data-aim=${!!this.walkAim} aria-hidden="true"></span>
      ${this.walkAim ? html`<span class="pill aim" data-walk-aim>${this.labelOf(this.walkAim)} · Enter</span>` : nothing}
      ${this.walkNote ? html`<span class="pill walknote" role="status" data-tone=${this.walkNote.tone} data-walk-note>${this.walkNote.text}</span>` : nothing}
      ${this.crossFloor
        ? html`<span class="pill cross-floor" role="status" data-walk-cross=${this.crossFloor.id}>${tr('המדרגות ממשיכות ל{floor}', { floor: this.crossFloor.name ?? tr('קומה אחרת') })}
            <sw-button size="lg" variant="ghost" data-walk-cross-go @click=${() => this.dispatchEvent(new CustomEvent<FloorRequestDetail>('floor-request', { detail: { floorId: this.crossFloor!.id }, bubbles: true, composed: true }))}>${tr('המשך לקומה')}</sw-button></span>`
        : nothing}
      <sw-walk-hud .starts=${this.description?.walk?.starts ?? NO_STARTS} .shown=${this.walkShown}
        @hud-exit=${() => this.stopWalk(true)} @hud-goto=${(e: CustomEvent<WalkHudGoto>) => this.ui.goto(e)} @hud-field=${(e: CustomEvent<WalkHudField>) => this.ui.field(e)} @hud-route=${(e: CustomEvent<WalkHudRoute>) => this.ui.routeToggle(e)}></sw-walk-hud>`;
  }

  // ---- the thumbnail strip: one small isometric per listed level, cached for the description it came from

  /** The thumbnail of a level from the cache ('' until the pass drew it); a new description or quality empties the
   * cache. render() only reads here - drawing happens in the scheduled pass (review nit of slice 1a). */
  private thumbFor(id: string): string {
    const src = this.thumbnailScene;
    if (!src || !this.view) return '';
    if (this.thumbsFor !== src || this.thumbsQuality !== this.quality) {
      this.thumbs.clear();
      this.thumbsFor = src;
      this.thumbsQuality = this.quality;
    }
    const have = this.thumbs.get(id);
    if (have === undefined) this.scheduleThumbs();
    return have ?? '';
  }

  /** One animation frame: draw every listed level without a picture, then redraw the main frame at once (the pass used
   * the canvas corner) and re-render the strip. A failed thumbnail is not cached: the next pass tries again. */
  private scheduleThumbs(): void {
    if (this.thumbPass || this.pauseGate.paused) return; // paused: the resume re-renders the strip, which asks again
    this.thumbPass = requestAnimationFrame(() => {
      this.thumbPass = 0;
      const src = this.thumbnailScene;
      const view = this.view;
      if (!src || !view || this.thumbsFor !== src) return;
      let drew = false;
      for (const l of this.levels) {
        if (this.thumbs.has(l.id)) continue;
        const url = view.renderThumbnail(src, l.id);
        if (url) {
          this.thumbs.set(l.id, url);
          drew = true;
        }
      }
      if (drew) view.redrawNow();
      this.setAttribute('data-3d-thumbs', String(this.thumbs.size));
      if (drew) this.requestUpdate();
    });
  }

  /** How many thumbnails the cache holds (tests: bounded by the listed levels). */
  get thumbnailCount(): number {
    return this.thumbs.size;
  }

  /** Host pixels of a scene point (tests click through it). */
  toScreen(p: Vec3): { x: number; y: number } | null {
    return this.view?.projectPoint(p) ?? null;
  }

  /** The view as a PNG data URL (the visual snapshots; phase 2's control image starts here). */
  capture(): string | null {
    return this.view?.capture() ?? null;
  }

  /** The control image of a floor skin (CR-006 2a): `desc` is a control description (skin-control.controlDescription)
   * drawn at level 2, isometric, CONTROL_W x CONTROL_H at pixel ratio 1 by a separate off-screen view in the one fixed
   * CONTROL_PALETTE (never the viewer's design tokens) - the view on screen, its camera and its quality are untouched.
   * PNG data URL, or null. */
  captureControl(desc: SceneDescription): string | null {
    return renderControlImage(desc, controlColor, CONTROL_W, CONTROL_H, CONTROL_BACKDROP);
  }

  async exportGltf(): Promise<Record<string, unknown>> {
    if (!this.view) throw new Error('3D view not ready');
    return this.view.exportGltf();
  }

  /** The existing download pattern (explore-plan-editor.exportJson): a Blob, an anchor with a download name, a click. */
  async download(): Promise<void> {
    if (this.exporting) return;
    this.exporting = true;
    try {
      const json = await this.exportGltf();
      const url = URL.createObjectURL(new Blob([JSON.stringify(json)], { type: 'model/gltf+json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `${safeFileName(this.exportName)}.gltf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      console.warn('sw-plan-3d: glTF export failed', err);
      this.showToast(EXPORT_FAILED_HE);
    } finally {
      this.exporting = false;
    }
  }

  private showToast(text: string): void {
    this.toaster.show(text);
  }

  private renderStrip() {
    if (this.levels.length < 2 || !this.thumbnailScene || !this.ready) return nothing;
    const listed = [...this.levels].sort((a, b) => b.elevation_m - a.elevation_m || (a.id < b.id ? -1 : 1));
    this.thumbs = keepIsos(this.thumbs, listed.map((l) => l.id));
    return html`<div class="strip" role="group" aria-label=${tr('מפלסים')} data-3d-strip>
      ${listed.map((l) => {
        const d = this.levelDots[l.id];
        return html`<button type="button" data-3d-thumb=${l.id} aria-pressed=${this.activeLevel === l.id ? 'true' : 'false'} title=${`${l.name} · ${l.elevation_m >= 0 ? '+' : '−'}${Math.abs(l.elevation_m).toFixed(1)} ${tr('מ׳')}`} @click=${() => this.pickLevel(l.id)}>
          <span class="pic"><img alt="" src=${this.thumbFor(l.id)} />${d && (d.presence > 0 || d.open || d.lit)
            ? html`<span class="dots" data-3d-dots=${l.id}>${d.presence > 0 ? html`<i data-dot="presence" title=${tr('תנועה')} style=${`--fade:${Math.max(0.35, d.presence).toFixed(2)}`}></i>` : nothing}${d.open ? html`<i data-dot="open" title=${tr('פתח פתוח')}></i>` : nothing}${d.lit ? html`<i data-dot="lit" title=${tr('תאורה דולקת')}></i>` : nothing}</span>`
            : nothing}</span><span>${l.name}</span>
        </button>`;
      })}
    </div>`;
  }

  /** What this element keeps in its top-end corner: the walk's minimap while the walk is on, else the time pill (the realistic level has a sun, no
   * screen owns the time, no kiosk hides it), else nothing. The same conditions renderTime() and renderWalk() draw by. */
  private cornerKind(): HudCorner {
    if (this.walkState === 'on') return this.walk ? 'minimap' : null;
    return this.quality === 3 && this.sunShown && this.sunAt === null && !this.kiosk ? 'pill' : null;
  }

  private cornerSent: HudCorner | undefined = undefined;
  /** Tell the host (once per change) what stands in the corner: it stacks its own blocks - the circuit buttons - below it (map/hud-layout.ts). */
  private syncCorner(): void {
    const corner = this.cornerKind();
    if (corner === this.cornerSent) return;
    this.cornerSent = corner;
    if (corner) this.setAttribute('data-corner', corner);
    else this.removeAttribute('data-corner');
    this.dispatchEvent(new CustomEvent<HudCornerDetail>('hud-corner', { detail: { corner }, bubbles: true, composed: true }));
  }

  /** The time pill (LOOK_SPEC section 7): the band's glyph and the site's local time, "עכשיו" while the slider is in
   * use, a click opens the slider and the date. */
  private renderTime() {
    const s = this.sunShown;
    if (!s || this.walkState === 'on' || this.sunAt !== null) return nothing; // a fixed instant: the screen shows the time
    const glyph = s.band === 'day' ? '☀' : s.band === 'night' ? '☾' : '◐';
    const today = siteLocal(Date.now(), this.site.zone);
    const ymd = this.timeManual?.ymd ?? [today.year, today.month, today.day];
    const date = `${ymd[0]}-${String(ymd[1]).padStart(2, '0')}-${String(ymd[2]).padStart(2, '0')}`;
    return html`<div class="timepill" role="group" aria-label=${tr('שעה ביום')} data-3d-time data-band=${s.band}>
        <button type="button" class="tp" aria-expanded=${this.timeOpen ? 'true' : 'false'} data-3d-time-toggle @click=${() => (this.timeOpen = !this.timeOpen)}><span aria-hidden="true">${glyph}</span> <span class="hh" data-3d-time-label>${hourLabel(s.hour)}</span></button>
        ${this.timeManual ? html`<button type="button" class="now" data-3d-time-now @click=${() => this.timeNow()}>${tr('עכשיו')}</button>` : nothing}
      </div>
      ${this.timeOpen
        ? html`<div class="timepop" data-3d-time-pop>
            <input type="range" min="0" max="24" step="0.25" aria-label=${tr('שעה ביום')} data-3d-time-slider .value=${String(s.hour)} @input=${(e: Event) => this.setTimeHour(Number((e.target as HTMLInputElement).value))} />
            <div class="row"><input type="date" lang=${dateInputLang()} aria-label=${tr('תאריך')} data-3d-time-date .value=${date} @change=${(e: Event) => this.setTimeDate((e.target as HTMLInputElement).value)} /><span>${TIME_BAND_HE[s.band as keyof typeof TIME_BAND_HE]} · ${tr('שמש')} ${s.elevation}°</span></div>
            ${this.site.known ? nothing : html`<div class="muted" data-3d-site-default>${tr('מיקום האתר לא הוגדר: מרכז הארץ')}</div>`}
          </div>`
        : nothing}`;
  }

  render() {
    const preset = typeof this.preset === 'string' ? this.preset : 'camera';
    const cameraId = typeof this.preset === 'string' ? '' : this.preset.camera.replace(/^cam:/, '');
    const q = this.quality;
    return html`
      <div class="stage"></div>
      ${!this.ready && !this.error ? html`<div class="spinner" data-3d-spinner>${tr('טוען תלת-ממד…')}</div>` : nothing}
      ${this.error ? html`<div class="spinner err" data-3d-error>${this.error}</div>` : nothing}
      ${this.overlays.length
        ? html`<div class="overlay">${this.overlays.map((p) => p.kind === 'label'
            ? html`<span class="room" aria-hidden="true" data-3d-room=${p.userData.id} data-3d-part=${p.id}>${p.text ?? ''}</span>`
            : p.kind === 'chip'
            ? html`<span class="chip" aria-hidden="true" data-3d-chip=${p.userData.id} data-3d-chip-part=${p.id} data-3d-part=${p.id}>${p.text ?? ''}</span>`
            : html`<button type="button" class="lbl" tabindex="-1" data-3d-label=${p.userData.id} data-3d-part=${p.id} aria-pressed=${this.selectedId === p.userData.id ? 'true' : 'false'} style=${`--lbl: ${pillInk(p.color)}`} @click=${() => this.emitSelect({ id: p.userData.id, kind: p.userData.kind, partId: p.id })}>${p.text ?? ''}</button>`)}${this.hiddenPills
            ? html`<span class="more" data-3d-more=${this.hiddenPills} title=${tr('ישויות ללא מצב מיוחד מוסתרות במבט הכללי; בחירה ברשימה או במפלס מציגה אותן')}>${tr('+{n} ישויות', { n: this.hiddenPills })}</span>`
            : nothing}</div>`
        : nothing}
      ${this.pillLayer.render()}
      ${this.renderStrip()}
      ${this.renderWalk()}
      <div class="bar" role="group" aria-label=${tr('תצוגות מוכנות')} data-3d-bar>
        <sw-chip data-preset-top ?selected=${preset === 'top'} @click=${() => this.pickPreset('top')}>${tr('מלמעלה')}</sw-chip>
        <sw-chip data-preset-iso ?selected=${preset === 'iso'} @click=${() => this.pickPreset('iso')}>${tr('איזומטרי')}</sw-chip>
        <sw-chip data-preset-persp ?selected=${preset === 'persp'} @click=${() => this.pickPreset('persp')}>${tr('פרספקטיבה')}</sw-chip>
        ${this.cameras.length
          ? html`<select data-preset-camera aria-label=${tr('מבט מהמצלמה')} .value=${cameraId} @change=${(e: Event) => this.onCameraChange(e)}>
              <option value="">${tr('מבט מהמצלמה…')}</option>
              ${this.cameras.map((c) => html`<option value=${c.id} ?selected=${c.id === cameraId}>${c.label}</option>`)}
            </select>`
          : nothing}
        <span class="sep" aria-hidden="true"></span>
        <sw-chip data-quality-auto title=${tr('אוטומטי: מתחיל ברמת ברירת המחדל ויורד רמה כשהמכשיר איטי')} ?selected=${this.mode === 'auto'} @click=${() => this.setMode('auto')}>${tr('אוטומטי')}</sw-chip>
        <sw-chip data-quality-1 title=${tr('רמה סכמטית: חומרים שטוחים, בלי צללים')} ?selected=${this.mode !== 'auto' && q === 1} @click=${() => this.setQuality(1)}>${tr('סכמטי')}</sw-chip>
        <sw-chip data-quality-2 title=${tr('רמה מלאה: צללים רכים, חומרים, חיתוך קירות')} ?selected=${this.mode !== 'auto' && q === 2} @click=${() => this.setQuality(2)}>${tr('מלא')}</sw-chip>
        <sw-chip data-quality-3-lite title=${tr('ריאליסטי קל: חומרים אמיתיים, שמש ושמיים, בלי האפקטים הכבדים')} ?selected=${this.mode === 'lite'} @click=${() => this.setMode('lite')}>${tr('ריאליסטי קל')}</sw-chip>
        <sw-chip data-quality-3 title=${tr('ריאליסטי: חומרים אמיתיים, שמש לפי שעה, הצללה עדינה וזכוכית')} ?selected=${this.mode === 'realistic'} @click=${() => this.setMode('realistic')}>${tr('ריאליסטי')}</sw-chip>
        ${q < 3 ? html`<sw-chip data-night-toggle title=${tr('מצב לילה: שמיים כהים, אור ירח, החדרים הדלוקים זוהרים')} ?selected=${this.night} aria-pressed=${this.night} @click=${() => this.setNight(!this.night)}>${tr('לילה')}</sw-chip>` : nothing}
        ${this.walkable
          ? html`<sw-chip data-walk-btn title=${tr('סיור בגובה עין: W A S D או החצים להליכה, Shift לריצה, גרירה להסתכלות, לחיצה על הרצפה להליכה לשם, Esc ליציאה')} ?selected=${this.walkState !== 'off'} @click=${() => this.requestWalk()}>${this.walkState === 'requested' ? tr('טוען סיור…') : tr('סיור')}</sw-chip>`
          : nothing}
        <!-- ST7-odd: a surface like the chips beside it - a ghost control over the rendered picture faded into whatever lay behind it -->
        <sw-button size="sm" icon="download" data-export-gltf ?disabled=${!this.ready || this.exporting} @click=${() => this.download()}>${this.exporting ? tr('מייצא…') : tr('ייצוא glTF')}</sw-button>
      </div>
      ${renderZoom(this.ready && !this.error, (f) => this.view?.zoomBy(f))}
      ${this.description?.estimated ? html`<div class="note" data-3d-estimated>${tr('≈ מידות משוערות (התוכנית לא כוילה)')}</div>` : nothing}
      ${this.fallback ? html`<div class="note fb" role="status" data-3d-fallback>${fallbackHe(this.rung)}</div>` : nothing}
      ${this.perfHint
        ? html`<div class="pill hint" role="status" data-3d-low-fps=${this.perfHint}>${tr('התצוגה איטית במכשיר הזה')}
            <sw-button size="sm" variant="ghost" data-3d-low-fps-switch @click=${() => this.setMode(this.perfHint!)}>${tr('מעבר ל{rung}', { rung: RUNG_HE[this.perfHint] })}</sw-button>
            <button type="button" class="x" aria-label=${tr('סגירה')} data-3d-low-fps-close @click=${() => (this.perfHint = null)}>×</button></div>`
        : nothing}
      ${q === 3 ? this.renderTime() : nothing}
      ${q === 3 ? html`<div class="vignette" aria-hidden="true"></div>` : nothing}
      ${this.toast ? html`<div class="toast" role="status" data-3d-toast>${this.toast}</div>` : nothing}
      ${this.hover ? html`<div class="tip" data-3d-tip data-3d-tip-kind=${this.hover.kind} style=${`left:${this.hover.x}px;top:${this.hover.y}px`}>${this.hover.label}</div>` : nothing}
      <div class="idle-still" data-idle-still ?data-on=${this.idle && this.hasIdleStill} aria-hidden=${this.idle && this.hasIdleStill ? 'false' : 'true'}><slot name="idle-still" @slotchange=${this.onIdleSlot}></slot></div>
    `;
  }

  private onCameraChange(e: Event): void {
    const v = (e.target as HTMLSelectElement).value;
    if (v) this.pickPreset({ camera: `cam:${v}` });
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'sw-plan-3d': SwPlan3d;
  }
}
