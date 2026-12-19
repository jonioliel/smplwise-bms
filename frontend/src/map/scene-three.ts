/**
 * The three.js realisation of a scene description (T087, design 10.2-10.4). Two quality levels (CR-006 slice 1a):
 * level 1 - flat Lambert materials, an ambient and a directional light, no shadows (exactly the phase-4 view, the
 * fallback); level 2 - a hemisphere sky and a shadow-casting sun (PCFSoftShadowMap, its camera fitted to the extent),
 * MeshStandardMaterial per token with a rough floor and a glossy translucent glass, a baked contact occlusion under
 * every wall and object (one instanced gradient plane - vertex AO cannot ride on shared unit geometry and a screen-space
 * pass would need the post-processing chain and a depth target on every frame), ACES tone mapping, and the cutaway:
 * walls on the camera's side facing it drop to CUTAWAY_HEIGHT_M, decided per quantised azimuth (scene-frame.cutawayIds -
 * deterministic for a camera state; a run counts by its point nearest to the camera, STUDIO-ISO-WALL-SEGMENT-2730) and
 * never from a camera preset. One InstancedMesh per instance group (a unit box or
 * a unit cylinder scaled per instance), a Mesh per prism, a Sprite per room / plan label (the temperature chips and the
 * entity pills are DOM labels of the element, laid out on the projected points), a fixed pool of MAX_GLOW_LIGHTS point
 * lights for the glows; OrbitControls with touch; the presets top / iso (a true isometric on an orthographic camera:
 * the building page's 30 deg axes) / persp (the 31 deg perspective of phase 4) / from a camera; picking by ray
 * (through translucent plates); a line outline on the selected item; GLTFExporter (without the outline); small
 * isometric thumbnails of one level from the same parts (the strip of the element). Frames render on demand - a
 * change, or damping still moving - unless continuous mode is on. Above 3,000 parts the small objects hide when the
 * camera is far. Colours come from the element's computed design tokens - the description carries names only. This is
 * the only module that imports the three bundle (the lazy chunk).
 */
import { rad } from './num';
import { ACESFilmicToneMapping, AmbientLight, BoxGeometry, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, DoubleSide, Euler, Float32BufferAttribute, FogExp2, GLTFExporter, Group, HemisphereLight, InstancedMesh, LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial, NeutralToneMapping, NoToneMapping, Object3D, OrbitControls, OrthographicCamera, PCFShadowMap, PCFSoftShadowMap, PMREMGenerator, PerspectiveCamera, Plane, PlaneGeometry, PointLight, Quaternion, Raycaster, SRGBColorSpace, Scene, ShapeUtils, Sprite, SpriteMaterial, Vector2, Vector3, WebGLRenderer, type WebGLRenderTarget } from './three-bundle';
import type { SceneDescription, ScenePart, Vec3 } from './scene-builder';
import { CUTAWAY_HEIGHT_M, ISO_DIR, NO_INSETS, PERSP_DIR, azimuthDeg, clampThumb, contentExtent, cutBox, cutawayIds, glowPoolWanted, insetFractions, isoFitFrame, isoFrame, levelExtent, perspFit, quantiseAzimuth, sceneExtent, SIGHT_CUT_STEP_M, SIGHT_MARGIN_M, sightClearY, sightCut, type Extent, type FrameInsets, type IsoFrame } from './scene-frame';
import { DEFAULT_REAL, REAL_KINDS, sectionCutY, RealMaterials, disposeDeep, RealModels, backdropColors, buildExterior, buildReal, lampColor, paintSky, assetBase, glowPlanOf, applyBackdrop, STUDIO, type Exterior, type RealBuilt, type RealSettings } from './scene-real';
import type { GlowRoom } from './room-glow';
import { DEFAULT_SITE, lightRecipe, poolLamps, shadowPenumbraTexels, sunPosition, type LightRecipe, type SunPosition } from './sun';
import { LOOK_STYLES, type LookStyle } from './look-style';
import { DEFAULT_DPR_CAP, pixelRatioFor, type Rung } from './quality-ladder';
import type { PostChain } from './post-chain';
import { aoVolumeInput, aoVolumeKey, type AoVolume } from './ao-volume'; // PLAN3D-REALISM2-2433
import { AO_LOOK, applyVolume, createAoUniforms, disposeAoUniforms } from './ao-shading'; // PLAN3D-REALISM2-2433
import { loadVolume } from './ao-cache'; // PLAN3D-REALISM2-2433

export type ScenePreset = 'top' | 'iso' | 'persp' | { camera: string };
/** 1 schematic, 2 full, 3 realistic (the rung - realistic or lite - is RealSettings.rung). */
export type QualityLevel = 1 | 2 | 3;
/** The sun's inputs (CR-029 S2): an instant, the site and the plan's north. */
interface SunInput {
  utcMs: number;
  latitude: number;
  longitude: number;
}
/** LOOK_SPEC section 8: door swing / slide and shutters. */
const DOOR_ANIM_MS = 350;
/** The eye of the walk (CR-029 S4): metres on the description's axes, the map's bearing (clockwise from plan up) and the
 * pitch (positive looks up). */
interface WalkCameraPose {
  x: number;
  y: number;
  z: number;
  heading_deg: number;
  pitch_deg: number;
}
/** LOOK_SPEC section 8: the walk entry flies down from the orbit pose. */
export const WALK_ENTRY_MS = 650;
const WALK_NEAR_M = 0.06;
export interface SceneHit {
  id: string;
  kind: string;
  partId: string;
}
interface SceneViewOptions {
  mount: HTMLElement;
  color: (token: string) => string;
  /** A click (no drag); the client point lets the walk turn a click on the floor into a walk there (CR-029 S4). */
  onSelect: (hit: SceneHit | null, clientX?: number, clientY?: number) => void;
  onHover: (hit: SceneHit | null, x: number, y: number) => void;
  onFrame: (frames: number, fps: number) => void;
  /** After every drawn frame (the element lays out its DOM chips on the projected points). */
  onDraw?: () => void;
  quality?: QualityLevel;
  /** K88: start in night mode (see setNight). */
  night?: boolean;
  /** A fixed device pixel ratio (the control image of a skin: exactly its size in pixels on every screen); default
   * min(2, devicePixelRatio). */
  pixelRatio?: number;
  /** The realistic level's dials (CR-029 S1: rung, style, furniture, textures, section cut). */
  real?: Partial<RealSettings>;
  /** The realistic rung's pixel-ratio cap - the person's `dpr_cap` dial (CR-029 section 3.5). Given here, a view that starts at that
   * rung draws its first frame at it (a cap handed over after construction would find the canvas already allocated at the default);
   * `setRealSettings({ dprCap })` moves it later. Default DEFAULT_DPR_CAP. Only the realistic rung reads it (quality-ladder.pixelRatioFor). */
  dprCap?: number;
  /** PLAN3D-POLISH-2430: 'content' (the live element) frames the overview presets on what the floor draws, fitted into the stage less
   * its overlays (setFrameInsets), again on a resize until the person moves the camera. Absent / 'plates': the frame of before on
   * the floor plates (the stills, the skin control image and the thumbnails depend on it). */
  fit?: 'plates' | 'content';
  /** Where the plan3d assets are served (default: plan3d/ next to index.html). */
  assetBase?: string;
  /** The realistic level asks for a frame after an asset (texture, model, post chunk) arrived. */
  onAsset?: () => void;
}

export const SMALL_PART_M = 0.6;
/** The one heaviness threshold of the view (design 10.4, CR-006 1c): above this many parts the small objects hide when
 * the camera is far, and level 2 runs HEAVY_CONFIG instead of FULL_CONFIG. The element's frame-budget probe then
 * measures that configuration, so a device that misses the budget with it falls back to level 1 - never a phone on
 * the full configuration of a heavy floor. */
const HIDE_SMALL_ABOVE_PARTS = 3000;
const HIDE_SMALL_DISTANCE_M = 45;
/** Every point light is a term in every lit shader: past a handful the frame rate (and the uniform budget) suffers. */
const MAX_GLOW_LIGHTS = 8;
/** The shadow map of the level-2 sun (one map for the whole extent: a 20 m hall gets ~1 cm texels). */
const SHADOW_MAP_PX = 2048;
/** What level 2 spends on a floor: the four levers of the heavy-floor budget (CR-006 §4.1.4 / 1c). */
interface HeavyConfig {
  /** The objects' instance groups cast and receive the sun's shadows (a second draw of every instance, PCF taps on
   * every fragment of 3,000 chairs covering the view). */
  objectShadows: boolean;
  /** The objects' instance groups shade with Lambert (diffuse only) instead of the standard PBR material; the
   * structure and the floor keep the standard one. */
  lambertObjects: boolean;
  /** The side of the sun's shadow map in texels. */
  shadowMapPx: number;
  /** The baked contact occlusion under walls and objects (one instanced, alpha-blended plane per part). */
  occlusion: boolean;
}
const FULL_CONFIG: HeavyConfig = { objectShadows: true, lambertObjects: false, shadowMapPx: SHADOW_MAP_PX, occlusion: true };
/** Above HIDE_SMALL_ABOVE_PARTS parts. Chosen by the uncapped frame-cost measurements of slice 1c on the 3,000-chair
 * floor in real Chrome, three runs (CR-006 §7c records them): the Lambert objects take 30-35 % off a frame at 1440 px
 * and 25-35 % at 390 px in every run (the per-fragment standard shading of the chairs covering the view was the cost,
 * as 1a suspected); the object shadows another ~17 % at 390 px; the 1024 shadow map gains nothing on its own but
 * 15-25 % more on top of Lambert in two runs of three (once the shading is cheap the shadow pass is a visible share) -
 * a heavy floor gets 2 cm shadow texels instead of 1 cm under the PCF blur; skipping the occlusion planes stayed
 * inside the noise, so the chairs keep their contact shadow. */
export const HEAVY_CONFIG: HeavyConfig = { objectShadows: false, lambertObjects: true, shadowMapPx: 1024, occlusion: true };
/** The contact occlusion under a part reaches this far past its footprint. */
const AO_SPREAD_M = 0.28;
/** PLAN3D-FURNMERGE-2434: the zoom buttons' ease and the iso camera's zoom bounds (1 = the preset's fit). */
const ZOOM_MS = 180;
const ZOOM_MIN = 0.4;
const ZOOM_MAX = 8;
/** One outline box per part of the selected item, up to this many (a long wall is a few boxes, a tribune a few rows). */
const MAX_OUTLINE_PARTS = 64;
const CLICK_SLOP_PX = 6;
const UPPER_PLATE_OPACITY = 0.35;
const LABEL_BG_ALPHA = 0.88;
const GLOW_INTENSITY = 8;
/** The orbit limit of the overview presets: never under the floor (a camera preset lifts it, a camera may look up). */
const ORBIT_MAX_POLAR = Math.PI / 2 - 0.02;
/** Glows are lights; cones and the state tints are translucent illustrations - a click passes through them to what
 * lies behind (a tint's room, an opening under its marker is the marker's own item). */
const NOT_PICKABLE = new Set(['glow', 'cone', 'tint']);
/** What throws a shadow at level 2 (glass and translucent illustrations do not: the shadow pass ignores opacity). */
const CASTERS = new Set(['wall', 'lintel', 'sill', 'head', 'door', 'object', 'connector', 'camera']);
const RECEIVERS = new Set(['floor', 'wall', 'object', 'connector', 'room', 'tint', 'lintel', 'sill', 'head']);
/** Without object shadows (HEAVY_CONFIG) only the structure takes part in the shadows - the floor under the objects
 * still shows the structure's shadows. */
const HEAVY_CASTERS = new Set(['wall', 'lintel', 'sill', 'head', 'door', 'connector']);
/** The parts the element draws as DOM labels at the projected point instead of sprites in the scene (the temperature
 * chips of 1b, the entity pills since 1c): readable at the overview, RTL, in the theme's tokens. */
const DOM_LABEL_KINDS = new Set(['chip', 'entity']);
/** What gets a contact occlusion at level 2: the structure and the objects standing on their floor. */
const AO_KINDS = new Set(['wall', 'object', 'connector']);
const AO_MAX_BASE_M = 0.5;
/** The sun of level 2 from the -x (a little -z) side: the shadows on the floor run toward +x, which the isometric
 * camera (at +x +z) sees as toward the viewer and to the right; the faces it sees are lit by the sky. */
const SUN_DIR: Vec3 = (() => {
  const n = Math.hypot(-0.6, 1.1, -0.25);
  return [-0.6 / n, 1.1 / n, -0.25 / n];
})();
/** Level 2 draws the structure (walls, lintels, sills, heads) in this token instead of map-structure: the 2D's dark
 * ink is a line colour, a lit wall needs a light albedo; the dark ink returns on the section caps of the cut walls. */
const WALL_TOKEN_3D = 'map-wall-3d';
const STRUCTURE_TOKEN = 'map-structure';
const CAP_HEIGHT_M = 0.025;
/** STUDIO-ROOM-OCCLUDE: the focused room's sight cut is decided again once the perspective eye moved this far (a still camera never
 * re-cuts; an orbit or the focus move re-cuts in these steps). */
const SIGHT_STEP_M = 0.25;
/** Level 3: the section plane lowered for a focused room keeps at least this much of the top level's walls (and objects) standing. */
const SIGHT_PLANE_MIN_M = 0.15;
/** Level 3: the kinds whose part above the section plane takes no click (the structure a room is seen over; an object keeps its
 * click, as PLAN3D-FURNMERGE-2434 has it). */
const SECTION_PICK_KINDS: ReadonlySet<string> = new Set(['wall', 'lintel', 'sill', 'head', 'window', 'door']);
/** Level 2's light: a bright hemisphere (a white sky over a cool ground) and a warm sun, exposed for ACES so a
 * mid-grey wall reads mid-grey - the tokens' colours are the albedo, the picture must not sink into shadow. */
const HEMI_SKY = 0xffffff;
const HEMI_GROUND = 0xe6ebf2;
const HEMI_INTENSITY = 2.1;
const SUN_COLOR = 0xfff3dc;
const SUN_INTENSITY = 3.0;
const EXPOSURE = 1.12;
/** K88 3D round 2, night mode (opt-in, never the default: the pixel baselines keep the day look): a dim cool sky, a
 * faint moon instead of the sun, lower exposure, and the lit rooms' glow lights stronger so the picture reads as a
 * house at night with its windows lit. */
const NIGHT_HEMI_SKY = 0x2a3c66;
const NIGHT_HEMI_GROUND = 0x0d1424;
const NIGHT_HEMI_INTENSITY = 0.75;
const NIGHT_MOON_COLOR = 0xbfd0ff;
const NIGHT_MOON_INTENSITY = 0.55;
const NIGHT_EXPOSURE = 0.9;
const NIGHT_GLOW_FACTOR = 2.6;
const NIGHT_AMBIENT = 0x8ea0cc;
/** PLAN3D-POLISH-2430, night readability: the moon lights the -x side, so the faces the overview cameras see (+x / +z) sank into the
 * navy sky and the outer walls vanished. A faint cool fill from the camera's side (no shadow) keeps the outlines readable; the lit
 * rooms stay the brightest thing in the picture. Levels 1-2 only (level 3 has its own rig). */
const NIGHT_FILL_COLOR = 0x9db2e8;
const NIGHT_FILL_INTENSITY = 0.55;
const NIGHT_FILL_SCHEMATIC = 0.35;
const NIGHT_FILL_DIR: Vec3 = [0.55, 0.45, 0.7];
const THUMB_W = 160;
const THUMB_H = 100;

const SKY_TMP = new Vector3();
const extentKey = (e: Extent): string => [e.x0, e.x1, e.z0, e.z1, e.y0, e.y1].map((v) => v.toFixed(2)).join(',');
/** The night fill of levels 1-2 (NIGHT_FILL_*): a shadowless directional light from the overview cameras' side. */
function nightFill(intensity: number): DirectionalLight {
  const fill = new DirectionalLight(NIGHT_FILL_COLOR, intensity);
  fill.name = 'night-fill';
  fill.position.set(NIGHT_FILL_DIR[0] * 10, NIGHT_FILL_DIR[1] * 10, NIGHT_FILL_DIR[2] * 10);
  return fill;
}
/** The direction the level-3 sun light comes from: the solar direction, never further below the horizon than -0.2 (the
 * twilight sun still lights from a sensible side; the light itself is off below -3 deg). */
function sunLightDir(sp: SunPosition): Vec3 {
  const v = new Vector3(sp.dir[0], Math.max(sp.dir[1], -0.2), sp.dir[2]).normalize();
  return [v.x, v.y, v.z];
}
const isSmall = (p: ScenePart): boolean => p.kind === 'object' && Math.max(p.size[0], p.size[1], p.size[2]) < SMALL_PART_M;
type Role = 'std' | 'floor' | 'glass' | 'object';
const roleOf = (p: ScenePart): Role => (p.kind === 'floor' ? 'floor' : p.color === 'map-glass' ? 'glass' : p.kind === 'object' ? 'object' : 'std');
type Placed = { obj: InstancedMesh | Mesh; index: number; part: ScenePart };

const sameVec = (a: readonly number[], b: readonly number[]): boolean => a.length === b.length && a.every((v, i) => v === b[i]);
const samePolygon = (a: [number, number][] | undefined, b: [number, number][] | undefined): boolean => {
  if (!a || !b) return a === b;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i][0] !== b[i][0] || a[i][1] !== b[i][1]) return false;
  return true;
};
/** Two parts that realise the same object (everything but a tint's opacity). */
const samePart = (a: ScenePart, b: ScenePart): boolean =>
  a.id === b.id && a.kind === b.kind && a.shape === b.shape && a.color === b.color && a.group === b.group && a.level_id === b.level_id && a.text === b.text && sameVec(a.position, b.position) && sameVec(a.size, b.size) && sameVec(a.rotation, b.rotation) && samePolygon(a.polygon, b.polygon) && (a.opacity === b.opacity || a.kind === 'tint');

/** A description that differs from another only in the opacity of its tints (a presence fade step): the same parts
 * in the same order, the same levels - the realised graph can stay and the tint materials take the new values. */
export function tintOnlyChange(from: SceneDescription, to: SceneDescription): boolean {
  if (from === to || from.parts.length !== to.parts.length || from.levels.length !== to.levels.length) return false;
  if (from.size[0] !== to.size[0] || from.size[1] !== to.size[1]) return false;
  for (let i = 0; i < from.levels.length; i++) {
    const a = from.levels[i];
    const b = to.levels[i];
    if (a.id !== b.id || a.elevation_m !== b.elevation_m || a.ceiling_height_m !== b.ceiling_height_m) return false;
  }
  let differs = false;
  for (let i = 0; i < from.parts.length; i++) {
    const a = from.parts[i];
    const b = to.parts[i];
    if (!samePart(a, b)) return false;
    if (a.opacity !== b.opacity) differs = true;
  }
  return differs;
}

/** Two DOM-label parts (a temperature chip, an entity pill) that draw the same label. */
const sameLabel = (a: ScenePart, b: ScenePart): boolean =>
  a.text === b.text && a.color === b.color && a.opacity === b.opacity && sameVec(a.position, b.position) && sameVec(a.size, b.size) && a.userData.id === b.userData.id && a.userData.kind === b.userData.kind;

/**
 * PERF3D-295: a description that differs from another only in what the scene graph never draws or draws in place - the
 * opacity of its tints (a presence fade step, as tintOnlyChange) and the DOM labels (DOM_LABEL_KINDS: a temperature chip's
 * reading, an entity pill's text or state colour - the element lays them out over the canvas, three realises nothing for
 * them). The same parts in the same order otherwise, the same levels and size; with a label changed, the realistic part must
 * be the same as well (level 3 reads its lamps and rooms from it). A home's meters push a new reading every few seconds: each
 * used to rebuild the whole graph, the shadow map and the cutaway.
 */
export function liveOnlyChange(from: SceneDescription, to: SceneDescription): boolean {
  if (from === to || from.parts.length !== to.parts.length || from.levels.length !== to.levels.length) return false;
  if (from.size[0] !== to.size[0] || from.size[1] !== to.size[1]) return false;
  for (let i = 0; i < from.levels.length; i++) {
    const a = from.levels[i];
    const b = to.levels[i];
    if (a.id !== b.id || a.elevation_m !== b.elevation_m || a.ceiling_height_m !== b.ceiling_height_m) return false;
  }
  let differs = false;
  let labels = false;
  for (let i = 0; i < from.parts.length; i++) {
    const a = from.parts[i];
    const b = to.parts[i];
    if (DOM_LABEL_KINDS.has(a.kind) && a.kind === b.kind && a.id === b.id && a.level_id === b.level_id && a.shape === b.shape) {
      if (!sameLabel(a, b)) differs = labels = true;
      continue;
    }
    if (!samePart(a, b)) return false;
    if (a.opacity !== b.opacity) differs = true;
  }
  if (labels && (from.real || to.real) && JSON.stringify(from.real ?? null) !== JSON.stringify(to.real ?? null)) return false;
  return differs;
}

/** The twelve edges of the unit box as line segments (an outline without EdgesGeometry). */
function unitBoxEdges(): BufferGeometry {
  const c = [-0.5, 0.5];
  const pts: number[] = [];
  for (const a of c) for (const b of c) {
    pts.push(-0.5, a, b, 0.5, a, b); // along x
    pts.push(a, -0.5, b, a, 0.5, b); // along y
    pts.push(a, b, -0.5, a, b, 0.5); // along z
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pts, 3));
  return g;
}

/** The contact-occlusion texture: black, opaque-ish in the middle, fading to the edge along a rounded-box falloff (an
 * instance stretched over a long wall keeps a soft band at its ends and a tight one along its faces). */
function occlusionTexture(): CanvasTexture {
  const n = 64;
  const canvas = document.createElement('canvas');
  canvas.width = n;
  canvas.height = n;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(n, n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const u = Math.abs((x + 0.5) / n - 0.5) * 2;
      const v = Math.abs((y + 0.5) / n - 0.5) * 2;
      const d = Math.max(u, v);
      const t = Math.min(1, Math.max(0, (d - 0.5) / 0.5));
      const a = (1 - t * t * (3 - 2 * t)) * 0.42;
      const i = (y * n + x) * 4;
      img.data[i + 3] = Math.round(a * 255);
    }
    ctx.putImageData(img, 0, 0);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/**
 * A vertical prism over a floor polygon (x, z relative to the part's origin), from y = 0 to y = h. Tolerates what the
 * builder can hand over: a closing duplicate, repeated points (a camera inside a wall gives zero-length fan edges), a
 * full-circle cone without its origin, a degenerate (zero-area) ring - that one yields null.
 */
export function prismGeometry(polygon: [number, number][], h: number): BufferGeometry | null {
  const ring: [number, number][] = [];
  for (const q of polygon) {
    const last = ring[ring.length - 1];
    if (!last || Math.hypot(q[0] - last[0], q[1] - last[1]) > 1e-6) ring.push(q);
  }
  while (ring.length > 1 && Math.hypot(ring[0][0] - ring[ring.length - 1][0], ring[0][1] - ring[ring.length - 1][1]) <= 1e-6) ring.pop();
  if (ring.length < 3 || !(h > 0)) return null;
  let area = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    area += a[0] * b[1] - b[0] * a[1];
  }
  if (Math.abs(area) < 1e-8) return null;
  const tris = ShapeUtils.triangulateShape(ring.map(([x, z]) => new Vector2(x, z)), []);
  const pos: number[] = [];
  for (const [i, j, k] of tris) {
    const [a, b, c] = [ring[i], ring[j], ring[k]];
    if (Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) < 1e-10) continue; // a zero-area sliver
    pos.push(a[0], h, a[1], b[0], h, b[1], c[0], h, c[1]); // the top cap
    pos.push(a[0], 0, a[1], c[0], 0, c[1], b[0], 0, b[1]); // the bottom cap, reversed
  }
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    pos.push(a[0], 0, a[1], b[0], 0, b[1], b[0], h, b[1], a[0], 0, a[1], b[0], h, b[1], a[0], h, a[1]);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** What one realisation of a part list holds (the main root tracks picking and the cutaway; a thumbnail does not). */
interface Realised {
  root: Group;
  lookup: Map<Object3D, ScenePart[]>;
  small: Object3D[];
  placed: Map<string, Placed>;
  glows: ScenePart[];
  ao: InstancedMesh | null;
  /** The realistic level's graph (level 3 only). */
  real: RealBuilt | null;
}

export class SceneView {
  readonly scene = new Scene();
  readonly persp = new PerspectiveCamera(50, 1, 0.05, 2000);
  readonly ortho = new OrthographicCamera(-1, 1, 1, -1, 0.05, 4000);
  readonly renderer: WebGLRenderer;
  readonly controls: OrbitControls;
  private active: PerspectiveCamera | OrthographicCamera = this.persp;
  private readonly root = new Group();
  private readonly unitBox = new BoxGeometry(1, 1, 1);
  private readonly unitCylinder = new CylinderGeometry(0.5, 0.5, 1, 24);
  private readonly unitPlane = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  private readonly boxEdges = unitBoxEdges();
  private readonly materials = new Map<string, { token: string; material: MeshLambertMaterial | MeshStandardMaterial; state: keyof LookStyle['states'] | null }>();
  private readonly outlineMaterial: LineBasicMaterial;
  private aoMaterial: MeshBasicMaterial | null = null;
  private readonly raycaster = new Raycaster();
  /** A fixed pool of point lights for the glows: a lamp switching on moves a light and sets its intensity, it never
   * changes the number of lights (which would recompile every lit shader). PLAN3D-POLISH-2430: the pool is in the scene only
   * where it lights something (syncGlowPool) - eight dark point lights still cost every lit fragment their loop. */
  private readonly glowPool: PointLight[] = [];
  private readonly lights = new Group();
  private sun: DirectionalLight | null = null;
  /** Every pickable object → the parts it carries (index = instanceId for an InstancedMesh, [0] otherwise). */
  private lookup = new Map<Object3D, ScenePart[]>();
  private placed = new Map<string, Placed>();
  /** The tint prisms by part id: each has its own material, so a fade step writes its opacity in place. */
  private tints = new Map<string, Mesh>();
  /** The camera cone prisms: each has its own material, so the section cut of level 3 clips them like the walls
   * (ST7-odd: a cone rises to the camera's mount height, above the cut, and showed as a translucent volume spilling past
   * the cut walls in the orbit views and as white wisps over the wall tops). */
  private cones: Mesh[] = [];
  /** The section planes as last applied (null: nothing cut), handed to a post chain that arrives later. */
  private cutPlanes: Plane[] | null = null;
  /** How many times the parts were realised (tests: a fade step must not add one). */
  private builds = 0;
  private smallGroups: Object3D[] = [];
  private outline: Group | null = null;
  private desc: SceneDescription | null = null;
  private extent: Extent | null = null;
  private selectedId: string | null = null;
  private preset: ScenePreset = 'iso';
  private orthoFrame: IsoFrame | null = null;
  /** PLAN3D-POLISH-2430: the overlays' pixels along each edge of the stage (SceneViewOptions.fit 'content'). */
  private frameInsetsPx: FrameInsets = { ...NO_INSETS };
  /** The person moved the camera since the last preset: a resize keeps their view (no re-fit). */
  private userCamera = false;
  /** The azimuth the cutaway was last applied for (null = nothing cut). */
  private cutAzimuth: number | null = null;
  /** The parts cut now and the height each keeps over its level's floor (CUTAWAY_HEIGHT_M; lower for the sight cut of a focused room). */
  private cutNow = new Map<string, number>();
  /** STUDIO-ROOM-OCCLUDE: the room the room card holds in focus (null = none), its plate as resolved for the description in force,
   * and the key (the room and the quantised eye) the sight cut was last decided for (null = no sight cut). */
  private focusRoomId: string | null = null;
  private focusPlate: { desc: SceneDescription; id: string; part: ScenePart | null } | null = null;
  private sightKey: string | null = null;
  /** Level 3: the section plane's height while the focused room stands behind a wall's cut (null = the setting's height). */
  private sightPlaneY: number | null = null;
  /** The dark section caps on the cut walls (level 2): one instanced box, rebuilt with the cut set. */
  private caps: InstancedMesh | null = null;
  private quality: QualityLevel;
  private night = false;
  private framed = false;
  private hideSmall = false;
  /** The description is heavy (above HIDE_SMALL_ABOVE_PARTS parts): level 2 runs HEAVY_CONFIG. */
  private heavy = false;
  /** A configuration forced for measurement (the live perf spec ranks the levers); null = the floor decides. */
  private heavyOverride: HeavyConfig | null = null;
  private disposed = false;
  private continuous = false;
  /** CR-029 S5-B: the frame loop is stopped (a hidden tab, the kiosk's idle phase) - see setPaused. */
  private paused = false;
  private raf = 0;
  private frames = 0;
  private fps = 0;
  private windowStart = 0;
  private windowFrames = 0;
  private lastReport = 0;
  private pressed: { x: number; y: number; id: number } | null = null;
  private lastHover: string | null = null;
  /** The eye-level walk (CR-029 S4): the orbit preset to return to, and the entry flight while it runs. Orbit controls are
   * off, the cutaway is off (walls full height) and the perspective camera is the eye. */
  private walking: { prevPreset: ScenePreset; fov: number; fly: { from: Vector3; fromQ: Quaternion; to: Vector3; toQ: Quaternion; t0: number; ms: number } | null } | null = null;
  // ---- the realistic level (CR-029 S1 / S2)
  private real: RealSettings;
  private realMats: RealMaterials | null = null;
  private realModels: RealModels | null = null;
  private realBuilt: RealBuilt | null = null;
  private exterior: Exterior | null = null;
  private post: PostChain | null = null;
  private postRung: string | null = null;
  private postLoading = false;
  private pmrem: PMREMGenerator | null = null;
  private envTarget: WebGLRenderTarget | null = null;
  private envElevation: number | null = null;
  private sunInput: SunInput = { utcMs: Date.now(), latitude: DEFAULT_SITE.latitude, longitude: DEFAULT_SITE.longitude };
  private sunPos: SunPosition | null = null;
  private recipe: LightRecipe = lightRecipe(45);
  private rig: { hemi: HemisphereLight; sun: DirectionalLight; moon: DirectionalLight; rim: DirectionalLight } | null = null;
  private clipPlane = new Plane(new Vector3(0, -1, 0), 0);
  private poolKey = '';
  /** PLAN3D-REALISM-2432: the room glow's weights of the graph being replaced (setDescription -> realise). */
  private glowCarry: Map<string, { room: GlowRoom; lit: number; presence: number }> | null = null;
  // PLAN3D-REALISM2-2433 S1: the baked AO volume of the shown levels' static geometry (ao-volume.ts), shared by every level-3
  // material through one uniform set; `aoKey` = the geometry hash it was baked for, `aoPending` counts a bake in flight (the
  // visual tests wait for realPending 0, so every capture has it: deterministic), `aoEnabled` the A/B switch of the evidence.
  private readonly aoUniforms = createAoUniforms();
  private aoKey: string | null = null;
  private aoPending = 0;
  private aoEnabled = true;
  private aoLast: { key: string; source: string; ms: number; dims: number[]; bytes: number; bakeMs: number } | null = null;
  /** The walk's interior fill (the room's daylight factor, eased); null outside a room or outside the walk. */
  private interior: { target: number; value: number } | null = null;
  /** Door leaves / shutters moving toward their new state (LOOK_SPEC section 8: 350 ms ease-in-out). */
  private anims: { obj: Object3D; from: { p: Vector3; q: Quaternion; sy: number }; to: { p: Vector3; q: Quaternion; sy: number }; t0: number; ms: number }[] = [];
  private motion = true;
  private readonly basePixelRatio: number;
  /** Fired with the latest renderer counters after a level-3 frame (the perf report). */
  lastFrameInfo: { calls: number; triangles: number } = { calls: 0, triangles: 0 };
  /** PLAN3D-FURNMERGE-2434: level 3 merges the static furniture per level and material (false: instanced as before - tests, the A/B). */
  mergeFurniture = true;

  constructor(private readonly opts: SceneViewOptions) {
    this.quality = opts.quality ?? 1;
    this.night = !!opts.night;
    this.real = { ...DEFAULT_REAL, ...(opts.real ?? {}) };
    if (typeof opts.dprCap === 'number' && Number.isFinite(opts.dprCap) && opts.dprCap > 0) this.realDprCap = opts.dprCap; // before the first applyQuality(): the first frame is at it
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.basePixelRatio = opts.pixelRatio ?? Math.min(2, window.devicePixelRatio || 1);
    this.renderer.setPixelRatio(this.basePixelRatio);
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.shadowMap.type = PCFSoftShadowMap;
    this.outlineMaterial = new LineBasicMaterial({ color: new Color(opts.color('accent')), depthTest: false, transparent: true });
    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.touchAction = 'none';
    opts.mount.appendChild(canvas);
    this.controls = new OrbitControls(this.persp, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.12;
    this.controls.maxPolarAngle = ORBIT_MAX_POLAR;
    this.controls.addEventListener('change', this.invalidate);
    this.controls.addEventListener('start', this.onUserCamera); // an orbit, a pan or a zoom by the person: the fit no longer follows the stage
    this.scene.add(this.lights);
    this.applyQuality();
    for (let i = 0; i < MAX_GLOW_LIGHTS; i++) this.glowPool.push(new PointLight(0xffffff, 0, 1, 2));
    this.syncGlowPool();
    this.scene.add(this.root);
    canvas.addEventListener('pointerdown', this.onDown);
    canvas.addEventListener('pointerup', this.onUp);
    canvas.addEventListener('pointermove', this.onMove);
    canvas.addEventListener('pointerleave', this.onLeave);
    canvas.addEventListener('pointercancel', this.onCancel);
    canvas.addEventListener('webglcontextrestored', this.onRestored); // three restores its state; one frame redraws it
    this.resize();
  }

  /** The camera in use: the perspective one, or the orthographic one of the isometric preset. */
  get camera(): PerspectiveCamera | OrthographicCamera {
    return this.active;
  }

  getQuality(): QualityLevel {
    return this.quality;
  }

  /** The configuration level 2 draws with now: FULL_CONFIG, or HEAVY_CONFIG above HIDE_SMALL_ABOVE_PARTS parts (or the
   * override of a measurement). */
  private config(): HeavyConfig {
    return this.heavyOverride ?? (this.heavy ? HEAVY_CONFIG : FULL_CONFIG);
  }

  /** The effective configuration with the heaviness flag (tests, the live perf spec's report). */
  heavyConfig(): HeavyConfig & { heavy: boolean } {
    return { heavy: this.heavy, ...this.config() };
  }

  /** Force a configuration (measurement only; null hands the choice back to the floor): the materials are dropped and
   * the description realised again with it. */
  setHeavyConfig(cfg: Partial<HeavyConfig> | null): void {
    this.heavyOverride = cfg ? { ...(this.heavy ? HEAVY_CONFIG : FULL_CONFIG), ...cfg } : null;
    for (const { material } of this.materials.values()) material.dispose();
    this.materials.clear();
    if (this.desc) {
      const d = this.desc;
      const sel = this.selectedId;
      this.desc = null; // never a tint-only shortcut: the graph must be realised with the new configuration
      this.setDescription(d);
      this.setSelected(sel);
    }
    this.invalidate();
  }

  /** The WebGL renderer behind the view (the visual baselines are renderer-specific: the spec records which one made
   * them and compares only on the same one). */
  rendererInfo(): { vendor: string; renderer: string } {
    const gl = this.renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    return { vendor: String(dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR)), renderer: String(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) };
  }

  /** The cost of a frame as drawn now, in milliseconds: `n` frames back to back, each followed by a one-pixel readback so
   * the GPU has finished it before the next starts (the live perf spec's uncapped measure - requestAnimationFrame is
   * vsync-capped, so an idle machine reports 60 fps for every configuration and cannot rank the levers). One warm-up
   * frame first: the shaders and the shadow map are one-off costs. */
  benchFrames(n = 60): number {
    const gl = this.renderer.getContext();
    const px = new Uint8Array(4);
    this.controls.update();
    this.updateCutaway();
    const one = () => {
      this.drawFrame();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    };
    one();
    const t0 = performance.now();
    for (let i = 0; i < n; i++) one();
    return (performance.now() - t0) / n;
  }

  // ---- quality: lights, renderer state, materials (a switch rebuilds the parts from the kept description)

  /** Switch the quality level: the lights and the renderer change, the cached materials are dropped and the same
   * description is realised again - the camera, the preset and the selection stay. */
  /** K88: night mode on / off - the lights and the glow strength change, the parts stay. */
  setNight(on: boolean): void {
    if (on === this.night) return;
    this.night = on;
    this.applyQuality();
    for (const light of this.glowPool) if (light.intensity > 0) light.intensity = GLOW_INTENSITY * (on ? NIGHT_GLOW_FACTOR : 1);
    this.invalidate();
  }

  getNight(): boolean {
    return this.night;
  }

  setQuality(q: QualityLevel): void {
    if (q === this.quality) return;
    this.quality = q;
    this.applyQuality();
    this.syncGlowPool();
    for (const { material } of this.materials.values()) material.dispose();
    this.materials.clear();
    if (this.desc) {
      const d = this.desc;
      const sel = this.selectedId;
      this.setDescription(d);
      this.setSelected(sel);
    }
    this.invalidate();
  }

  private applyQuality(): void {
    for (const child of [...this.lights.children]) {
      this.lights.remove(child);
      if (child instanceof DirectionalLight) child.dispose();
      else if (child instanceof AmbientLight || child instanceof HemisphereLight) child.dispose();
    }
    this.sun = null;
    this.rig = null;
    this.cutAzimuth = null;
    this.sightKey = null;
    this.sightPlaneY = null;
    this.cutNow.clear();
    const night = this.night;
    // the realistic level's renderer state is undone for levels 1-2 (their pictures must not move)
    this.renderer.localClippingEnabled = this.quality === 3;
    // PERF3D-295: the sun's shadow map is drawn when what it shows changed, never per frame - at level 2 as at level 3. The map
    // depends on the casters, their visibility and the sun (fitSun: a fixed direction, a box over the extent), never on the
    // camera, so an orbit, a zoom or a pinch re-used the same map every frame while redrawing every caster into it (a second
    // pass over the whole floor). Every change of a caster or of the sun raises markShadows(); the pixels are the same.
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.shadowMap.type = this.quality === 3 ? PCFShadowMap : PCFSoftShadowMap;
    this.applyPixelRatio();
    this.scene.environment = null;
    this.scene.fog = null;
    if (this.quality === 3) {
      this.applyRealRig();
      return;
    }
    if (this.quality === 2) {
      this.renderer.shadowMap.enabled = true;
      this.renderer.toneMapping = ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = night ? NIGHT_EXPOSURE : EXPOSURE;
      this.lights.add(night ? new HemisphereLight(NIGHT_HEMI_SKY, NIGHT_HEMI_GROUND, NIGHT_HEMI_INTENSITY) : new HemisphereLight(HEMI_SKY, HEMI_GROUND, HEMI_INTENSITY));
      const sun = night ? new DirectionalLight(NIGHT_MOON_COLOR, NIGHT_MOON_INTENSITY) : new DirectionalLight(SUN_COLOR, SUN_INTENSITY);
      sun.castShadow = true;
      sun.shadow.mapSize.set(SHADOW_MAP_PX, SHADOW_MAP_PX);
      sun.shadow.bias = -0.0004;
      sun.shadow.normalBias = 0.03;
      this.lights.add(sun);
      this.lights.add(sun.target);
      this.sun = sun;
      this.fitSun();
      if (night) this.lights.add(nightFill(NIGHT_FILL_INTENSITY));
    } else {
      this.renderer.shadowMap.enabled = false;
      this.renderer.toneMapping = NoToneMapping;
      this.renderer.toneMappingExposure = 1;
      this.lights.add(night ? new AmbientLight(NIGHT_AMBIENT, 0.7) : new AmbientLight(0xffffff, 1.6));
      const sun = night ? new DirectionalLight(NIGHT_MOON_COLOR, 0.5) : new DirectionalLight(0xffffff, 1.4);
      sun.position.set(1, 2, 1.2);
      this.lights.add(sun);
      if (night) this.lights.add(nightFill(NIGHT_FILL_SCHEMATIC));
    }
  }

  /** The pixel ratio of the level and the rung (quality-ladder.pixelRatioFor: levels 1-2 the device's, the lite rung 1, the realistic
   * rung the person's cap) on the canvas and, at level 3, on the post chain whose targets are sized in device pixels. Called wherever
   * one of its inputs can have changed - applyQuality (the first build, a level or rung change) and setRealSettings (the cap). A ratio
   * already in place is left alone: the canvas is not re-allocated (which would clear it) and the chain keeps the state it is in. */
  private applyPixelRatio(): void {
    const rung: Rung = this.quality === 3 ? this.real.rung : this.quality === 2 ? 'full' : 'schematic';
    const ratio = pixelRatioFor(rung, this.basePixelRatio, this.realDprCap);
    if (this.renderer.getPixelRatio() !== ratio) this.renderer.setPixelRatio(ratio);
    if (this.quality === 3) this.post?.setPixelRatio(ratio); // below level 3 the chain is not drawn: it is brought along when level 3 returns
  }

  /** The sun and its shadow camera around the extent: an orthographic box that holds the whole floor from the sun's
   * side (a fixed direction: the shadows are part of the deterministic look, not of the camera). At level 3 the
   * direction is the solar position (CR-029 S2), the box padded by 4 m (LOOK_SPEC section 3). */
  private fitSun(): void {
    const sun = this.sun;
    const e = this.extent;
    if (!sun || !e) return;
    const cx = (e.x0 + e.x1) / 2;
    const cy = (e.y0 + e.y1) / 2;
    const cz = (e.z0 + e.z1) / 2;
    const r = Math.max(Math.hypot(e.x1 - e.x0, e.y1 - e.y0, e.z1 - e.z0) / 2, 2) * 1.05 + (this.quality === 3 ? 4 : 0);
    const dir: Vec3 = this.quality === 3 && this.sunPos ? sunLightDir(this.sunPos) : SUN_DIR;
    sun.position.set(cx + dir[0] * r * 2, cy + dir[1] * r * 2, cz + dir[2] * r * 2);
    sun.target.position.set(cx, cy, cz);
    sun.target.updateMatrixWorld();
    const px = this.quality === 3 ? (this.real.rung === 'realistic' && !this.heavy ? 2048 : 1024) : this.config().shadowMapPx;
    if (sun.shadow.mapSize.x !== px) {
      // a new map size takes a new render target: three allocates it on the next shadow pass when the old one is gone
      sun.shadow.mapSize.set(px, px);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    }
    // PLAN3D-LEVEL3-2435: the realistic rung's penumbra in metres, not in texels - the blur was 8 texels of whatever the extent
    // gave (9 cm on a house, 25 cm on a hall); now ~7 cm wherever the map's texels allow (shadowPenumbraTexels)
    if (this.quality === 3 && this.real.rung === 'realistic') sun.shadow.radius = shadowPenumbraTexels(r, px, LOOK_STYLES[this.real.style].rig.shadowRadius);
    const cam = sun.shadow.camera;
    cam.left = -r;
    cam.right = r;
    cam.top = r;
    cam.bottom = -r;
    cam.near = 0.1;
    cam.far = r * 4;
    cam.updateProjectionMatrix();
    sun.shadow.needsUpdate = true;
    this.markShadows();
  }

  /** The shadow map must be drawn again on the next frame (a caster moved, appeared, hid, or the sun moved). */
  private markShadows(): void {
    this.renderer.shadowMap.needsUpdate = true;
  }

  /** PLAN3D-POLISH-2430: the glow pool is in the scene where it can light something - the lit levels (2 and 3: the glows of
   * level 2, the lamp pool of level 3) always, the schematic level only while a glow holds one of its lights. Adding or
   * removing the pool changes the light count (one shader recompile), so it moves only on a level switch or when the
   * schematic floor's first lamp goes on / its last goes off - never per state push. */
  private syncGlowPool(): void {
    const want = glowPoolWanted(this.quality, this.glowPool.some((l) => l.intensity > 0));
    for (const light of this.glowPool) {
      if (want && light.parent !== this.scene) this.scene.add(light);
      else if (!want && light.parent) light.removeFromParent();
    }
  }

  /** The glow pool's lights now in the scene (tests: none at an unlit schematic floor). */
  get glowLightsInScene(): number {
    return this.glowPool.filter((l) => l.parent === this.scene).length;
  }

  /** How often the context came back (tests). */
  restoredCount = 0;

  private onUserCamera = (): void => {
    this.userCamera = true;
  };

  /** The live fit follows the stage: re-fit the overview preset now when the person has not moved the camera. */
  private refit(): void {
    if (this.opts.fit !== 'content' || this.userCamera || this.walking || typeof this.preset !== 'string' || !this.desc) return;
    this.setPreset(this.preset);
  }
  /** The content extent the last live fit framed (refit on a new description only when it changed). */
  private fittedKey = '';

  /** The overlay insets as fractions of the stage now (tests: the free part the building must fill). */
  frameInsetFractions(): FrameInsets {
    const m = this.opts.mount;
    return insetFractions(this.frameInsetsPx, m.clientWidth || 1, m.clientHeight || 1);
  }

  /** PLAN3D-POLISH-2430: the stage's overlay pixels per edge (the element's bar, the host's top controls); the overview presets
   * keep the building out from under them. */
  setFrameInsets(px: FrameInsets): void {
    const p = this.frameInsetsPx;
    if (p.top === px.top && p.right === px.right && p.bottom === px.bottom && p.left === px.left) return;
    this.frameInsetsPx = { ...px };
    this.refit();
  }

  /** The WebGL context came back: three re-creates its programs, buffers and textures from the scene as it draws, but what
   * was RENDERED into a target is gone - the shadow map, the prefiltered environment (PMREM) and the post chain's targets
   * (PLAN3D-POLISH-2430). The shadow map is drawn afresh; at level 3 the environment is prefiltered again from the dome and
   * the post chain is built again for the rung, so the realistic picture comes back too, not only its geometry. */
  private onRestored = (): void => {
    this.restoredCount++;
    this.markShadows();
    if (!this.disposed && this.quality === 3) {
      this.post?.dispose();
      this.post = null;
      this.postRung = null;
      this.envTarget?.dispose();
      this.envTarget = null;
      this.pmrem?.dispose();
      this.pmrem = null;
      this.envElevation = null;
      this.ensurePost();
      this.applyTime();
    }
    this.invalidate();
  };

  // ---- the realistic level (CR-029 S1 / S2): rig, sky, environment, post chain, section cut, lamp pool, animation

  /** The DPR cap of the top rung (the person's / device's dial; LOOK_SPEC section 10 default 1.25): the constructor's `dprCap`, then
   * `setRealSettings`. Read by applyPixelRatio only. */
  private realDprCap = DEFAULT_DPR_CAP;

  /** The light rig of level 3 from the solar recipe and the style (LOOK_SPEC section 3), created once per switch. */
  private applyRealRig(): void {
    const s = LOOK_STYLES[this.real.style].rig;
    this.renderer.shadowMap.enabled = true;
    this.renderer.toneMapping = NeutralToneMapping;
    const hemi = new HemisphereLight(0xffffff, 0x445566, 1);
    const sun = new DirectionalLight(0xffffff, 3);
    sun.castShadow = true;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.025;
    sun.shadow.blurSamples = 12;
    sun.shadow.radius = this.real.rung === 'realistic' ? s.shadowRadius : 3;
    const moon = new DirectionalLight(0xbfd0ff, 0);
    const rim = new DirectionalLight(0x7cc8ff, 0);
    this.lights.add(hemi, sun, sun.target, moon, rim);
    this.sun = sun;
    this.rig = { hemi, sun, moon, rim };
    this.fitSun();
    this.applyTime();
  }

  /** The sun, the sky, the exposure, the environment and the lamps for the current instant and style. */
  private applyTime(): void {
    if (this.quality !== 3 || !this.rig) return;
    const st = LOOK_STYLES[this.real.style];
    const S = st.rig;
    const north = this.desc?.real?.north_deg ?? 0;
    const sp = sunPosition(this.sunInput.utcMs, this.sunInput.latitude, this.sunInput.longitude, north);
    this.sunPos = sp;
    const r = lightRecipe(sp.elevation);
    this.recipe = r;
    const { hemi, sun, moon, rim } = this.rig;
    const inside = this.interior ? (S.interiorFill[0] + (S.interiorFill[1] - S.interiorFill[0]) * this.interior.value) * 0.7 : 1;
    sun.intensity = r.sunIntensity * 0.55 * S.sunScale;
    sun.color.setRGB(r.sunColor[0], r.sunColor[1], r.sunColor[2]);
    sun.visible = sp.elevation > -3;
    sun.castShadow = sp.elevation > -3;
    hemi.color.setRGB(r.hemiSky[0], r.hemiSky[1], r.hemiSky[2]);
    hemi.groundColor.setRGB(r.hemiGround[0], r.hemiGround[1], r.hemiGround[2]);
    hemi.intensity = r.hemiIntensity * S.hemiScale * inside;
    moon.intensity = r.moon * S.moonScale;
    const e = this.extent;
    const c = e ? new Vector3((e.x0 + e.x1) / 2, 0, (e.z0 + e.z1) / 2) : new Vector3();
    const dist = e ? Math.hypot(e.x1 - e.x0, e.z1 - e.z0) + 10 : 20;
    moon.position.copy(c).add(new Vector3(-dist, dist * 0.9, dist * 0.4));
    moon.target = sun.target;
    if (S.rim) {
      const d = sunLightDir(sp);
      rim.color.setHex(S.rim.color);
      rim.intensity = S.rim.intensity * (this.walking ? 0.6 : 1);
      rim.position.copy(c).addScaledVector(new Vector3(-d[0], 0.5, -d[2]).normalize(), dist);
      rim.target = sun.target;
    } else rim.intensity = 0;
    this.renderer.toneMappingExposure = r.exposure * (S.exposureDay + (S.exposureNight - S.exposureDay) * r.night) * (this.walking ? 1.05 : 1);
    this.fitSun();
    this.scene.environmentIntensity = (S.envNight + (S.envDay - S.envNight) * r.day) * inside;
    if (this.walking) {
      const f = S.fog;
      const col = new Color(f.color).multiplyScalar(1 - r.night * 0.6);
      if (this.real.backdrop === 'studio') col.set(backdropColors(r, this.real.style, 'studio')[2]); // PLAN3D-FURNMERGE-2434: the far ground fades into the dark sky
      this.scene.fog = new FogExp2(col.getHex(), f.density);
    } else this.scene.fog = null;
    if (this.exterior) {
      paintSky(this.exterior, r, sunLightDir(sp), this.real.style);
      applyBackdrop(this.exterior, this.real.backdrop ?? 'sky', !!this.walking, r, this.real.style); // PLAN3D-REALISM-2432 (the ground disc's colour with it)
      // the environment (IBL) is prefiltered from the dome; again only when the sun moved a degree (a slider drag is cheap)
      const q = Math.round(sp.elevation) * 1000 + Math.round(sp.azimuth / 5);
      if (q !== this.envElevation) {
        this.envElevation = q;
        this.pmrem ??= new PMREMGenerator(this.renderer);
        const next = this.pmrem.fromScene(this.exterior.domeScene, 0, 1, 1000);
        this.envTarget?.dispose();
        this.envTarget = next;
      }
      this.scene.environment = this.envTarget?.texture ?? null;
    }
    this.applyLamps();
    this.realBuilt?.glow?.setLook(this.real.style, r.night); // PLAN3D-REALISM-2432
    this.post?.setLook(this.real.style, r.night);
    this.renderer.shadowMap.needsUpdate = true;
    this.invalidate();
  }

  /** The lamp bodies glow while on (emissive in their colour temperature, day / night strength) and the pool's lights go
   * to the lit lamps nearest the camera by distance bucket (sun.poolLamps; never a change of the light count). */
  private applyLamps(): void {
    if (this.quality !== 3) return;
    const real = this.desc?.real;
    const S = LOOK_STYLES[this.real.style].rig;
    const night = this.recipe.night;
    const lamps = (real?.lamps ?? []).map((l) => ({ ...l }));
    for (const p of this.desc?.parts ?? []) if (p.kind === 'glow' && p.userData.kind === 'entity') lamps.push({ id: p.id, owner: p.id, level_id: p.level_id ?? '', position: p.position, kind: 'ceiling', color_k: 3000, lumens: 800, on: true });
    for (const [id, m] of this.realBuilt?.bulbs ?? []) {
      const lamp = lamps.find((l) => l.id === `lamp:${id}`);
      if (lamp?.on) {
        m.emissive.copy(lampColor(lamp.color_k));
        m.emissiveIntensity = S.lampEmissiveDay + (S.lampEmissiveNight - S.lampEmissiveDay) * night;
      } else m.emissiveIntensity = 0;
    }
    const cam = this.active.position;
    const chosen = poolLamps(lamps, [cam.x, cam.y, cam.z], MAX_GLOW_LIGHTS);
    this.poolKey = chosen.map((l) => l.id).join(',');
    const pool = S.lampPoolDay + (S.lampPoolNight - S.lampPoolDay) * night;
    this.glowPool.forEach((light, i) => {
      const l = chosen[i];
      if (!l) {
        light.intensity = 0;
        return;
      }
      const base = l.kind === 'floor' ? 6 : l.kind === 'wall' ? 5 : 11;
      light.color.copy(lampColor(l.color_k));
      // R3 G5: the lumens scale by their square root (a 3,600 lm panel 1.7x a bulb, not 3x): a small room under two panels blew out
      light.intensity = base * pool * Math.min(2, Math.max(0.4, Math.sqrt(l.lumens / 1200)));
      light.distance = 0;
      light.decay = 2;
      // R3 G5: a ceiling fitting's point light sits 0.45 m under the bulb (a pendant's 0.25 m): a point 5 cm from the
      // ceiling plate lit a 1 m hotspot above the lamp (1 / d^2) that bloom turned into a halo over the whole ceiling
      const drop = l.kind === 'floor' || l.kind === 'wall' ? 0.05 : l.kind === 'pendant' ? 0.25 : 0.45;
      light.position.set(l.position[0], l.position[1] - drop, l.position[2]);
    });
  }

  /** The section cut (LOOK_SPEC section 5): one world plane over the top visible level - PLAN3D-R32-ANSWERS-2438 (owner Q-MAP-13):
   * low at 1.25 m (the default) or at 0.6 x its ceiling (`wall_cut` mid, before) - the caps of that level shown at it; never in
   * the walk; off by the setting. */
  private applyCut(): void {
    if (this.quality !== 3 || !this.realMats) return;
    const d = this.desc;
    const top = d && d.levels.length ? [...d.levels].sort((a, b) => b.elevation_m - a.elevation_m || (a.id < b.id ? -1 : 1))[0] : null;
    const on = !!top && this.real.sectionCut && !this.walking && typeof this.preset === 'string';
    // STUDIO-ROOM-OCCLUDE: lowered while a focused room stands behind a wall's cut (updateCutaway: sightPlaneY)
    const y = top ? Math.min(sectionCutY(top, this.real.wallCut), this.sightPlaneY ?? Infinity) : 0;
    this.clipPlane.constant = y;
    this.realMats.setClip(on ? [this.clipPlane] : null);
    // the camera cones (level-2 illustrations kept at level 3) are cut with the walls: a cone stands from the floor to
    // the camera's mount height, above the cut, and would otherwise show as a ghost volume over and past the cut walls
    for (const c of this.cones) if (!Array.isArray(c.material)) c.material.clippingPlanes = on ? [this.clipPlane] : null;
    // the GTAO normal / depth pass is cut too (ST7-odd: it drew the occlusion of the full-height walls over the sky)
    this.cutPlanes = on ? [this.clipPlane] : null;
    this.post?.setClip(this.cutPlanes);
    this.realBuilt?.glow?.setClip(this.cutPlanes); // PLAN3D-REALISM-2432
    const caps = this.realBuilt?.caps;
    // the caps are built at 0.6 of the ceiling (scene-real-builder): moved to the cut in force
    const capShift = top ? y - (top.elevation_m + top.ceiling_height_m * 0.6) : 0;
    if (caps) for (const c of caps.children) {
      c.visible = on && c.userData.level === top!.id && (!c.userData.edge || LOOK_STYLES[this.real.style].cut.edge !== null);
      c.position.y = c.userData.level === top?.id ? capShift : 0;
    }
    this.realBuilt?.glow?.setCut(on ? y : null, on ? top!.id : null); // PLAN3D-R32-ANSWERS-2438: the wall-top state bars sit on the cut
    this.renderer.shadowMap.needsUpdate = true;
  }

  /** Change the realistic level's dials: the style re-tints and re-lights; the rung, the furniture or the texture source
   * realise the description again; the section cut moves the plane; the DPR cap re-sizes the canvas (and the post chain) at once
   * while the realistic rung draws - below level 3 and on the lite rung it is only kept for the next time. */
  setRealSettings(next: Partial<RealSettings> & { dprCap?: number; motion?: boolean }): void {
    const before = this.real;
    const { dprCap, motion, ...rest } = next;
    if (typeof motion === 'boolean') this.motion = motion;
    const capMoved = typeof dprCap === 'number' && Number.isFinite(dprCap) && dprCap > 0 && dprCap !== this.realDprCap;
    if (capMoved) this.realDprCap = dprCap;
    this.real = { ...this.real, ...rest };
    if (this.quality !== 3) return;
    // PLAN3D-REALISM2-2433: the floor finish swaps the room floors' material (merged per material): realised again
    // PLAN3D-R32-ANSWERS-2438: the state marks' settings build other glow meshes: realised again too (a rare settings change)
    const rebuild = before.rung !== this.real.rung || before.furniture !== this.real.furniture || before.textures !== this.real.textures || before.floorFinish !== this.real.floorFinish
      || JSON.stringify(before.marks ?? null) !== JSON.stringify(this.real.marks ?? null);
    if (before.style !== this.real.style) {
      this.realMats?.setStyle(this.real.style);
      const st = LOOK_STYLES[this.real.style];
      if (this.exterior) {
        (this.exterior.band.material as MeshBasicMaterial).color.setHex(st.horizon.color);
        (this.exterior.contact.material as MeshBasicMaterial).opacity = st.ground.contact;
      }
      for (const c of this.realBuilt?.caps?.children ?? []) {
        const m = (c as Mesh).material as MeshBasicMaterial;
        if (c.userData.edge) m.color.setHex(st.cut.edge ?? st.cut.cap);
        else m.color.setHex(st.cut.cap);
      }
      this.envElevation = null;
      this.recolour(); // R3 G2: the state plates and frames take the style's colours
      if (!rebuild) this.applyTime(); // re-tinted and re-lit: no geometry rebuild (LOOK_SPEC section 1)
    } else if (before.backdrop !== this.real.backdrop && !rebuild) this.applyTime(); // PLAN3D-REALISM-2432: the backdrop
    this.post?.setReflections(this.real.reflections !== false); // PLAN3D-LEVEL3-2435: a pass switch, no rebuild
    if (rebuild) {
      this.realMats?.setRung(this.real.rung);
      this.realMats?.setSource(this.real.textures);
      this.applyQuality(); // (the pixel ratio with it: the new rung's, at the cap as it is now)
      this.rebuildNow();
    } else {
      this.applyCut();
      if (capMoved) this.applyPixelRatio();
    }
    this.invalidate();
  }

  getRealSettings(): RealSettings {
    return { ...this.real };
  }

  /** The instant and the site of the sun (CR-029 S2: the site clock or the slider). */
  setSun(input: Partial<SunInput>): void {
    this.sunInput = { ...this.sunInput, ...input };
    this.applyTime();
  }

  /** What the sun is doing now (the time pill: elevation, azimuth, night factor). */
  sunState(): { elevation: number; azimuth: number; night: number; day: number } | null {
    return this.sunPos ? { elevation: this.sunPos.elevation, azimuth: this.sunPos.azimuth, night: this.recipe.night, day: this.recipe.day } : null;
  }

  /** The CSS backdrop stops of the sky behind the canvas (the element paints them). */
  skyBackdrop(): [string, string, string] {
    return backdropColors(this.recipe, this.real.style, this.real.backdrop ?? 'sky');
  }

  /** The walk entered a room: its daylight factor drives the interior fill (eased dt x 3); null: outside / no room. */
  setInterior(daylight: number | null): void {
    if (daylight === null) this.interior = null;
    else this.interior = { target: daylight, value: this.interior?.value ?? daylight };
    this.applyTime();
  }

  /** Assets still loading (textures, models) - the visual tests wait for 0 before a capture. */
  get realPending(): number {
    return (this.realMats?.pending ?? 0) + (this.realModels?.pending ?? 0) + (this.postLoading ? 1 : 0) + this.aoPending; // PLAN3D-REALISM2-2433: a bake in flight
  }

  /** The post chain's passes (tests; [] without one). */
  get postPasses(): string[] {
    return this.post?.passes ?? [];
  }

  /** PLAN3D-LEVEL3-2435: the floor reflections drawn now (tests: the realistic rung with the dial on). */
  get floorReflections(): boolean {
    return this.post?.reflections ?? false;
  }

  /** The section plane constants the post chain's GTAO pass clips with (null: no chain, no GTAO or nothing cut; tests). */
  get postClip(): number[] | null {
    return this.post?.clip?.map((p) => Math.round(p.constant * 1000) / 1000) ?? null;
  }

  /** The realistic graph's counters (the perf report). */
  get realStats(): RealBuilt['stats'] | null {
    return this.realBuilt?.stats ?? null;
  }

  /** PLAN3D-REALISM2-2433 S1: bake (or read from this browser's cache) the AO volume of the description's static geometry when
   * it changed; until it arrives the materials draw without it (strength 0). A newer description supersedes a bake in flight. */
  private requestBakedAo(desc: SceneDescription): void {
    const input = aoVolumeInput(desc);
    const key = aoVolumeKey(input);
    if (key === this.aoKey) return;
    this.aoKey = key;
    applyVolume(this.aoUniforms, null);
    this.post?.setBakedAo(false);
    this.aoPending++;
    const t0 = performance.now();
    loadVolume(input, key)
      .then(({ volume, source }) => {
        if (this.disposed || this.aoKey !== key) return;
        this.setVolume(volume);
        this.aoLast = volume ? { key, source, ms: Math.round(performance.now() - t0), dims: [...volume.plan.dims], bytes: volume.data.length, bakeMs: volume.stats.ms } : null;
      })
      .catch((err) => console.warn('sw-plan-3d: baked AO failed, drawing without it', err))
      .finally(() => {
        this.aoPending--;
        if (this.disposed) return;
        this.opts.onAsset?.();
        this.invalidate();
      });
  }

  private setVolume(volume: AoVolume | null): void {
    applyVolume(this.aoUniforms, volume);
    if (!this.aoEnabled) this.aoUniforms.swAoStrength.value = 0;
    this.post?.setBakedAo(!!volume && this.aoEnabled);
  }

  /** PLAN3D-REALISM2-2433: the baked AO on / off (the evidence's A/B; on by default). GTAO steps back up while it is off. */
  setBakedAo(on: boolean): void {
    this.aoEnabled = on;
    const has = this.aoLast !== null && this.aoUniforms.swAoVol.value.image.width > 1;
    this.aoUniforms.swAoStrength.value = on && has ? AO_LOOK.strength : 0;
    this.post?.setBakedAo(on && has);
    this.invalidate();
  }

  /** The baked AO now (tests, the perf report): null before the first bake of a level-3 graph. */
  get bakedAo(): { key: string; source: string; ms: number; dims: number[]; bytes: number; bakeMs: number; strength: number; gtao: { samples: number; blend: number } | null } | null {
    return this.aoLast ? { ...this.aoLast, strength: this.aoUniforms.swAoStrength.value, gtao: this.post?.gtaoState ?? null } : null;
  }

  /** The grade uniforms of the post chain (tests; null without a chain). */
  get postGrade(): PostChain['grade'] | null {
    return this.post?.grade ?? null;
  }

  /** The level-3 roughness factors by library id (tests, the evidence). */
  get realRoughness(): Record<string, number> {
    return this.realMats?.roughnessOf() ?? {};
  }

  /** Load the post chain chunk for the rung (once; a rung change re-creates the chain). */
  private ensurePost(): void {
    if (this.quality !== 3 || this.postLoading) return;
    if (this.post && this.postRung === this.real.rung) return;
    this.post?.dispose();
    this.post = null;
    this.postLoading = true;
    const rung = this.real.rung;
    void import('./post-chain')
      .then(({ PostChain }) => {
        if (this.disposed || this.quality !== 3 || this.real.rung !== rung) return;
        const w = this.opts.mount.clientWidth || 1;
        const h = this.opts.mount.clientHeight || 1;
        this.post = new PostChain(this.renderer, this.scene, this.active, rung, w, h, this.real.style);
        this.post.setLook(this.real.style, this.recipe.night);
        this.post.setClip(this.cutPlanes); // the chain may arrive after the cut was applied
        this.post.setBakedAo(this.aoEnabled && this.aoUniforms.swAoStrength.value > 0); // PLAN3D-REALISM2-2433
        this.post.setReflections(this.real.reflections !== false); // PLAN3D-LEVEL3-2435
        this.postRung = rung;
      })
      .catch((err) => console.warn('sw-plan-3d: post chain failed to load, drawing without it', err))
      .finally(() => {
        this.postLoading = false;
        this.opts.onAsset?.();
        this.invalidate();
      });
  }

  /** Realise the kept description again now (an asset arrived, a rung changed). */
  rebuildNow(): void {
    if (!this.desc) return;
    const d = this.desc;
    const sel = this.selectedId;
    this.desc = null;
    this.setDescription(d);
    this.setSelected(sel);
  }

  // ---- building

  /** R3 G2: at level 3 the state layer's colours are the style's (LOOK_SPEC section 2 "states"), not the UI tokens: the
   * open-door frame glows in `open_door`, the presence plate and ring take `presence`. null: not a state token. */
  private stateOf(token: string): keyof LookStyle['states'] | null {
    if (this.quality !== 3) return null;
    if (token === 'danger') return 'open_door';
    if (token === 'map-presence') return 'presence';
    return null;
  }

  private material(token: string, opacity: number, doubleSided = false, role: Role = 'std'): MeshLambertMaterial | MeshStandardMaterial {
    // an object on a heavy floor shades with Lambert (HEAVY_CONFIG): its own cache entry, so a floor that crosses the
    // threshold between two descriptions never reuses the other configuration's material
    const lambert = this.quality >= 2 && role === 'object' && this.config().lambertObjects;
    const state = this.stateOf(token);
    const key = `${token}|${opacity}|${doubleSided ? 2 : 1}|${this.quality >= 2 ? (lambert ? 'object-lambert' : role) : 'l1'}${state ? `|s3:${this.real.style}` : ''}`;
    let entry = this.materials.get(key);
    if (!entry) {
      // a double-sided translucent surface draws in one pass (three would draw it twice, back then front)
      const sides = doubleSided ? { side: DoubleSide, forceSinglePass: true } : {};
      const tok = this.quality >= 2 && token === STRUCTURE_TOKEN && role === 'std' ? WALL_TOKEN_3D : token;
      const color = state ? new Color(LOOK_STYLES[this.real.style].states[state]) : new Color(this.opts.color(tok));
      let material: MeshLambertMaterial | MeshStandardMaterial;
      if (this.quality >= 2 && role === 'glass') {
        material = new MeshStandardMaterial({ color, roughness: 0.12, metalness: 0.25, transparent: true, opacity: Math.max(opacity, 0.35), depthWrite: false, side: DoubleSide, forceSinglePass: true });
      } else if (state === 'open_door') {
        // the frame is an emitter (LOOK_SPEC section 2: emissive .9): it reads at night and in the dark style, and blooms a little
        material = new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9, roughness: 0.6, metalness: 0, ...sides });
      } else if (this.quality >= 2 && !lambert) {
        material = new MeshStandardMaterial({ color, roughness: role === 'floor' ? 1 : 0.88, metalness: 0, transparent: opacity < 1, opacity, depthWrite: opacity >= 1, ...sides });
      } else {
        material = new MeshLambertMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1, ...sides });
      }
      entry = { token: tok, material, state };
      this.materials.set(key, entry);
    }
    return entry.material;
  }

  /** Read the tokens again (a theme switch between two descriptions recolours the cached materials). */
  private recolour(): void {
    for (const { token, material, state } of this.materials.values()) {
      if (state) {
        material.color.set(LOOK_STYLES[this.real.style].states[state]);
        if ('emissive' in material && material.emissiveIntensity > 0) material.emissive.copy(material.color);
      } else material.color.set(this.opts.color(token));
    }
    for (const m of this.tints.values()) {
      const st = m.userData.state as keyof LookStyle['states'] | null | undefined;
      if (st && !Array.isArray(m.material)) (m.material as MeshStandardMaterial).color.set(LOOK_STYLES[this.real.style].states[st]);
    }
    this.outlineMaterial.color.set(this.opts.color('accent'));
  }

  /** R3 G2: the state plates of the realistic level. Level 2 paints a lit room with a saturated plate (map-lit, alpha .45)
   * over its floor and a presence plate + ring (alpha .36 / .75): at level 3 the lamps light the room (the plate would
   * hide the floor material), so the lit plate is dropped, the presence plate thins to .13 and the ring to .34
   * (LOOK_SPEC section 2). Levels 1-2 keep every part (their baselines). */
  private statePart(p: ScenePart): ScenePart | null {
    if (p.kind !== 'tint') return p;
    if (p.id.endsWith('#lit')) return null;
    // PLAN3D-REALISM-2432: the presence plate and ring give way to the room glow's cool edge and wash (scene-real buildReal)
    if (p.id.endsWith('#presence-ring') || p.id.endsWith('#presence')) return null;
    if (p.id.endsWith('#alarm')) return null; // PLAN3D-R32-ANSWERS-2438: the room glow's alarm marks draw it
    return p;
  }

  private transform(o: Object3D, p: ScenePart): void {
    o.position.set(p.position[0], p.position[1], p.position[2]);
    o.quaternion.setFromEuler(new Euler(rad(p.rotation[0]), rad(p.rotation[1]), rad(p.rotation[2]), 'YXZ'));
  }

  /** With several levels shown the plate of every level above the lowest is translucent, so a lower level stays visible
   * through the (full-size) default plate; the screen may still pass one level at a time. */
  private plateOpacity(p: ScenePart, desc: SceneDescription | null = this.desc): number {
    const levels = desc?.levels ?? [];
    if (p.kind !== 'floor' || levels.length < 2) return p.opacity;
    const lowest = Math.min(...levels.map((l) => l.elevation_m));
    const mine = levels.find((l) => l.id === p.level_id);
    return mine && mine.elevation_m > lowest ? Math.min(p.opacity, UPPER_PLATE_OPACITY) : p.opacity;
  }

  private shadows(o: Mesh | InstancedMesh, p: ScenePart): void {
    if (this.quality < 2) return;
    const objects = this.config().objectShadows;
    o.castShadow = (objects ? CASTERS : HEAVY_CASTERS).has(p.kind) && p.color !== 'map-glass';
    o.receiveShadow = RECEIVERS.has(p.kind) && (objects || p.kind !== 'object');
  }

  private label(p: ScenePart): Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.globalAlpha = LABEL_BG_ALPHA;
      ctx.fillStyle = this.opts.color('surface');
      ctx.beginPath();
      ctx.roundRect(8, 16, 496, 96, 48);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = this.opts.color(p.color);
      ctx.font = 'bold 44px Heebo, "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.direction = 'rtl';
      ctx.fillText(p.text ?? '', 256, 66, 480);
    }
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    const sprite = new Sprite(new SpriteMaterial({ map: texture, transparent: true, depthTest: true }));
    sprite.position.set(p.position[0], p.position[1], p.position[2]);
    sprite.scale.set(Math.max(p.size[0], 0.5), Math.max(p.size[1], 0.2), 1);
    return sprite;
  }

  private single(p: ScenePart, desc: SceneDescription): Object3D | null {
    if (p.shape === 'box' || p.shape === 'cylinder') {
      const mesh = new Mesh(p.shape === 'cylinder' ? this.unitCylinder : this.unitBox, this.material(p.color, this.plateOpacity(p, desc), false, roleOf(p)));
      this.transform(mesh, p);
      mesh.scale.set(Math.max(p.size[0], 1e-3), Math.max(p.size[1], 1e-3), Math.max(p.size[2], 1e-3));
      this.shadows(mesh, p);
      return mesh;
    }
    if (p.shape === 'prism') {
      const geometry = prismGeometry(p.polygon ?? [], p.size[1]);
      if (!geometry) return null;
      const shared = this.material(p.color, p.opacity, true, roleOf(p));
      // a tint owns its material: a fade step changes its opacity alone (a shared material would fade every room);
      // a cone owns its material: the section cut clips it (applyCut) without clipping whatever shares the colour
      const material = p.kind === 'tint' || p.kind === 'cone' ? shared.clone() : shared;
      const mesh = new Mesh(geometry, material);
      if (p.kind === 'tint') {
        mesh.userData.ownMaterial = true;
        mesh.userData.state = this.stateOf(p.color); // R3 G2: a style switch recolours the clone too
      } else if (p.kind === 'cone') {
        mesh.userData.ownMaterial = true;
        mesh.userData.cone = true;
      }
      mesh.position.set(p.position[0], p.position[1], p.position[2]);
      this.shadows(mesh, p);
      return mesh;
    }
    if (DOM_LABEL_KINDS.has(p.kind)) return null; // the element draws chips and entity pills as DOM at the projected point
    if (p.kind === 'label' && this.opts.fit === 'content') return null; // PLAN3D-POLISH-2430: the live element draws the room / plan names as DOM plates
    if (p.shape === 'sprite') return this.label(p);
    return null; // lights come from the pool (setDescription)
  }

  /** The contact occlusion of level 2: one instanced plane under every wall, object and connector box standing on its
   * level's floor, a little wider than the footprint. Skipped when nothing qualifies. */
  private occlusion(parts: ScenePart[], desc: SceneDescription): InstancedMesh | null {
    if (this.quality !== 2 || !this.config().occlusion) return null;
    const elevation = new Map(desc.levels.map((l) => [l.id, l.elevation_m]));
    const lowest = desc.levels.length ? Math.min(...desc.levels.map((l) => l.elevation_m)) : 0;
    const under = parts.filter((p) => AO_KINDS.has(p.kind) && (p.shape === 'box' || p.shape === 'cylinder') && p.position[1] - p.size[1] / 2 <= (elevation.get(p.level_id ?? '') ?? lowest) + AO_MAX_BASE_M);
    if (!under.length) return null;
    if (!this.aoMaterial) this.aoMaterial = new MeshBasicMaterial({ map: occlusionTexture(), color: 0x000000, transparent: true, depthWrite: false });
    const mesh = new InstancedMesh(this.unitPlane, this.aoMaterial, under.length);
    const m = new Matrix4();
    const q = new Quaternion();
    const e = new Euler();
    const pos = new Vector3();
    const scl = new Vector3();
    under.forEach((p, i) => {
      q.setFromEuler(e.set(0, rad(p.rotation[1]), 0, 'YXZ'));
      pos.set(p.position[0], p.position[1] - p.size[1] / 2 + 0.012, p.position[2]);
      scl.set(p.size[0] + 2 * AO_SPREAD_M, 1, p.size[2] + 2 * AO_SPREAD_M);
      m.compose(pos, q, scl);
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    mesh.name = 'ao';
    mesh.renderOrder = 1;
    return mesh;
  }

  /** Realise a list of parts into a group: the instance groups, the singles, the sprites, the occlusion. The same parts
   * in the same order give the same objects in the same order (design rule 4). */
  private realise(parts: ScenePart[], desc: SceneDescription, plain = false): Realised {
    const out: Realised = { root: new Group(), lookup: new Map(), small: [], placed: new Map(), glows: [], ao: null, real: null };
    const groups = new Map<string, ScenePart[]>();
    const singles: ScenePart[] = [];
    // level 3 (CR-029 S1): the structure and the objects come from the realistic description (scene-real.ts); the state
    // layer below keeps the level-2 path. A thumbnail (`plain`) draws the level-2 silhouette.
    if (this.quality === 3 && !plain && desc.real) {
      this.realMats ??= new RealMaterials(this.opts.assetBase ?? assetBase(), () => this.onRealAsset());
      this.realMats.ao = this.aoUniforms; // PLAN3D-REALISM2-2433
      this.realModels ??= new RealModels(this.opts.assetBase ?? assetBase(), () => this.onRealAsset());
      this.realMats.setStyle(this.real.style);
      this.realMats.setRung(this.real.rung);
      this.realMats.setSource(this.real.textures);
      const glow = { night: this.recipe.night, prev: this.motion ? this.glowCarry : null, now: performance.now() }; // PLAN3D-REALISM-2432
      const built = buildReal({ desc, real: desc.real, parts, settings: this.real, heavy: desc.parts.length > HIDE_SMALL_ABOVE_PARTS, mats: this.realMats, models: this.realModels, glow, mergeFurniture: this.mergeFurniture });
      out.real = built;
      out.root.add(built.root);
      for (const [o, ps] of built.lookup) out.lookup.set(o, ps as ScenePart[]);
      parts = parts.filter((p) => !REAL_KINDS.has(p.kind)).map((p) => this.statePart(p)).filter((p): p is ScenePart => p !== null);
    }
    for (const p of parts) {
      if (p.group && (p.shape === 'box' || p.shape === 'cylinder')) {
        const bucket = groups.get(p.group);
        if (bucket) bucket.push(p);
        else groups.set(p.group, [p]);
      } else singles.push(p);
    }
    const m = new Matrix4();
    const q = new Quaternion();
    const pos = new Vector3();
    const scl = new Vector3();
    const e = new Euler();
    for (const [key, group] of groups) {
      // the key is shape|colour|opacity; read them from the parts, never by splitting (a token could hold a bar)
      const first = group[0];
      const mesh = new InstancedMesh(first.shape === 'cylinder' ? this.unitCylinder : this.unitBox, this.material(first.color, first.opacity, false, roleOf(first)), group.length);
      group.forEach((p, i) => {
        q.setFromEuler(e.set(rad(p.rotation[0]), rad(p.rotation[1]), rad(p.rotation[2]), 'YXZ'));
        pos.set(p.position[0], p.position[1], p.position[2]);
        scl.set(Math.max(p.size[0], 1e-3), Math.max(p.size[1], 1e-3), Math.max(p.size[2], 1e-3));
        m.compose(pos, q, scl);
        mesh.setMatrixAt(i, m);
        out.placed.set(p.id, { obj: mesh, index: i, part: p });
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      mesh.name = key;
      this.shadows(mesh, first);
      out.lookup.set(mesh, group);
      out.root.add(mesh);
      if (group.every(isSmall)) out.small.push(mesh);
    }
    for (const p of singles) {
      if (p.shape === 'light') {
        out.glows.push(p);
        continue;
      }
      const o = this.single(p, desc);
      if (!o) continue;
      o.name = p.id;
      if (!NOT_PICKABLE.has(p.kind)) out.lookup.set(o, [p]);
      if (o instanceof Mesh && (p.shape === 'box' || p.shape === 'cylinder')) out.placed.set(p.id, { obj: o, index: 0, part: p });
      out.root.add(o);
      if (isSmall(p)) out.small.push(o);
    }
    out.ao = this.occlusion(parts, desc);
    if (out.ao) out.root.add(out.ao);
    return out;
  }

  private disposeGroup(group: Group): void {
    for (const child of [...group.children]) {
      group.remove(child);
      if (child.name === 'real' || child.name === 'exterior') {
        disposeDeep(child);
        continue;
      }
      if (child instanceof InstancedMesh) child.dispose();
      else if (child instanceof Mesh && child.geometry !== this.unitBox && child.geometry !== this.unitCylinder) child.geometry.dispose();
      if (child instanceof Mesh && child.userData.ownMaterial && !Array.isArray(child.material)) child.material.dispose();
      if (child instanceof Sprite) {
        child.material.map?.dispose();
        child.material.dispose();
      }
    }
  }

  private clear(): void {
    this.setSelected(null);
    this.disposeGroup(this.root);
    for (const light of this.glowPool) light.intensity = 0;
    this.lookup.clear();
    this.placed.clear();
    this.tints.clear();
    this.cones = [];
    this.smallGroups = [];
    this.cutAzimuth = null;
    this.sightKey = null;
    this.sightPlaneY = null;
    this.cutNow.clear();
    this.caps = null; // disposed with the root's children
    this.realBuilt = null;
    this.exterior = null; // disposed with the root's children
    this.envElevation = null;
  }

  /** A texture, a model or the post chain arrived: one frame; a model also needs the graph realised again (debounced). */
  private realRebuildTimer = 0;
  private builtModels = 0;
  private onRealAsset(): void {
    this.invalidate();
    const v = this.realModels?.version ?? 0;
    if (this.quality === 3 && v !== this.builtModels && !this.realRebuildTimer) {
      this.realRebuildTimer = window.setTimeout(() => {
        this.realRebuildTimer = 0;
        if (!this.disposed && this.quality === 3) this.rebuildNow();
      }, 30);
    }
    this.opts.onAsset?.();
  }

  setDescription(desc: SceneDescription): void {
    if (this.desc && liveOnlyChange(this.desc, desc)) {
      // a presence fade step or a new reading on a DOM label (PERF3D-295): the graph stays (no rebuild of the instancing or
      // the shadow map), the tints take their new opacity in place; the element lays the labels out from the new description
      for (const p of desc.parts) {
        if (p.kind !== 'tint') continue;
        const sp = this.quality === 3 && desc.real ? this.statePart(p) : p; // level 3 thins the presence plates (R3 G2)
        const mesh = this.tints.get(p.id);
        if (sp && mesh && !Array.isArray(mesh.material)) mesh.material.opacity = sp.opacity;
      }
      this.realBuilt?.glow?.updateWeights(glowPlanOf(desc, desc.parts)); // PLAN3D-REALISM-2432: the presence fade step
      this.desc = desc;
      this.invalidate();
      return;
    }
    // level 3: the door leaves and shutters as drawn now, so a state change animates from here (LOOK_SPEC section 8)
    const before = new Map<string, { p: Vector3; q: Quaternion; sy: number }>();
    for (const [id, o] of this.realBuilt?.leaves ?? []) before.set(id, { p: o.position.clone(), q: o.quaternion.clone(), sy: o.scale.y });
    for (const [id, s] of this.realBuilt?.shutters ?? []) before.set(id, { p: s.mesh.position.clone(), q: s.mesh.quaternion.clone(), sy: s.mesh.scale.y });
    this.anims = [];
    this.glowCarry = this.realBuilt ? (this.realBuilt.glow?.state() ?? new Map()) : null; // PLAN3D-REALISM-2432: a lit / presence change fades from here
    this.clear();
    this.markShadows(); // a new graph: new casters
    this.recolour();
    this.desc = desc;
    this.extent = sceneExtent(desc);
    this.heavy = desc.parts.length > HIDE_SMALL_ABOVE_PARTS;
    this.builds++;
    this.builtModels = this.realModels?.version ?? 0;
    const built = this.realise(desc.parts, desc);
    this.realBuilt = built.real;
    if (built.real) this.requestBakedAo(desc); // PLAN3D-REALISM2-2433
    if (built.real && this.extent) {
      this.exterior = buildExterior(this.extent, this.real.style, this.real.rung === 'realistic');
      this.root.add(this.exterior.root);
      const now = performance.now();
      const animate = (id: string, obj: Object3D) => {
        const was = before.get(id);
        if (!was || !this.motion) return;
        const to = { p: obj.position.clone(), q: obj.quaternion.clone(), sy: obj.scale.y };
        if (was.p.distanceTo(to.p) < 1e-4 && was.q.angleTo(to.q) < 1e-4 && Math.abs(was.sy - to.sy) < 1e-4) return;
        obj.position.copy(was.p);
        obj.quaternion.copy(was.q);
        obj.scale.y = was.sy;
        obj.visible = true;
        this.anims.push({ obj, from: was, to, t0: now, ms: DOOR_ANIM_MS });
      };
      for (const [id, o] of built.real.leaves) animate(id, o);
      for (const [id, s] of built.real.shutters) animate(id, s.mesh);
    }
    for (const child of [...built.root.children]) {
      this.root.add(child);
      if (child instanceof Mesh && child.userData.cone) this.cones.push(child);
      else if (child instanceof Mesh && child.userData.ownMaterial) this.tints.set(child.name, child);
    }
    this.lookup = built.lookup;
    this.placed = built.placed;
    this.smallGroups = built.small;
    let glows = 0;
    for (const p of built.glows) {
      const light = this.glowPool[glows++];
      if (!light) continue; // past the pool: the lamp keeps its glow colour, without a light of its own
      light.color.set(this.opts.color(p.color));
      light.intensity = GLOW_INTENSITY * (this.night ? NIGHT_GLOW_FACTOR : 1);
      light.distance = Math.max(p.size[0], 1);
      light.position.set(p.position[0], p.position[1], p.position[2]);
    }
    this.syncGlowPool();
    this.hideSmall = desc.parts.length > HIDE_SMALL_ABOVE_PARTS;
    if (!this.hideSmall) for (const g of this.smallGroups) g.visible = true;
    this.fitSun();
    if (!this.framed) this.framed = this.setPreset('iso');
    else if (this.opts.fit === 'content') {
      // PLAN3D-POLISH-2430: another level shown on its own (or every level again) frames what is drawn now; a live state push
      // draws the same extent and moves nothing, and a camera the person moved stays where they put it
      const key = extentKey(contentExtent(desc));
      if (key !== this.fittedKey) this.refit();
    }
    this.updateCutaway();
    if (this.quality === 3) {
      this.ensurePost();
      this.applyCut();
      this.applyTime();
    }
    this.invalidate();
  }

  /** One step of the door / shutter animations (ease-in-out quad); true while any runs. */
  private stepAnims(): boolean {
    if (!this.anims.length) return false;
    const now = performance.now();
    this.anims = this.anims.filter((a) => {
      const t = Math.min(1, (now - a.t0) / a.ms);
      const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      a.obj.position.lerpVectors(a.from.p, a.to.p, e);
      a.obj.quaternion.slerpQuaternions(a.from.q, a.to.q, e);
      a.obj.scale.y = a.from.sy + (a.to.sy - a.from.sy) * e;
      if (t >= 1 && a.to.sy <= 1e-3 && a.obj.name.startsWith('shutter:')) a.obj.visible = false;
      return t < 1;
    });
    this.renderer.shadowMap.needsUpdate = true;
    return this.anims.length > 0;
  }

  // ---- selection and presets

  /** Outline every part that stands for the source item (a wall is one box per straight segment). */
  setSelected(sourceId: string | null): void {
    this.selectedId = sourceId;
    if (this.outline) {
      this.root.remove(this.outline);
      this.outline = null;
      this.invalidate();
    }
    if (!sourceId || !this.desc) return;
    const parts = this.desc.parts.filter((p) => p.userData.id === sourceId && p.kind !== 'cone' && p.kind !== 'floor' && p.kind !== 'tint' && !DOM_LABEL_KINDS.has(p.kind) && (p.shape === 'box' || p.shape === 'cylinder' || p.shape === 'prism' || p.shape === 'sprite')).slice(0, MAX_OUTLINE_PARTS);
    if (!parts.length) return;
    const group = new Group();
    const elevation = new Map(this.desc.levels.map((l) => [l.id, l.elevation_m]));
    for (const part of parts) {
      const line = new LineSegments(this.boxEdges, this.outlineMaterial);
      // a cut part is outlined as drawn: the kept box, or nothing at all when the cut hides it
      const kept = this.cutNow.get(part.id);
      const cut = kept !== undefined ? cutBox(part, elevation.get(part.level_id ?? '') ?? 0, kept) : { y: part.position[1], h: part.size[1] };
      if (!cut) continue;
      if (part.shape === 'prism') {
        const poly = part.polygon ?? [];
        if (!poly.length) continue;
        const xs = poly.map((q) => q[0]);
        const zs = poly.map((q) => q[1]);
        const w = Math.max(...xs) - Math.min(...xs);
        const d = Math.max(...zs) - Math.min(...zs);
        line.position.set(part.position[0] + (Math.max(...xs) + Math.min(...xs)) / 2, part.position[1] + part.size[1] / 2, part.position[2] + (Math.max(...zs) + Math.min(...zs)) / 2);
        line.scale.set(w * 1.04 + 0.05, part.size[1] * 1.04 + 0.05, d * 1.04 + 0.05);
      } else {
        this.transform(line, part);
        line.position.y = cut.y;
        line.scale.set(part.size[0] * 1.06 + 0.05, cut.h * 1.06 + 0.05, (part.shape === 'sprite' ? 0.1 : part.size[2]) * 1.06 + 0.05);
      }
      line.renderOrder = 10;
      group.add(line);
    }
    this.outline = group;
    this.root.add(group);
    this.invalidate();
  }

  /** Put a camera in charge of the controls (the orthographic one for the isometric preset). */
  /** PLAN3D-FURNMERGE-2434: the + / - buttons. `factor` > 1 comes closer: the orthographic (iso) camera's zoom, else the
   * perspective eye along its line to the orbit target - eased over ZOOM_MS (at once without motion), within bounds
   * relative to the drawn building; never in the walk. The live fit stops following the stage, as after a wheel zoom. */
  zoomBy(factor: number): void {
    if (this.walking || !(factor > 0) || factor === 1) return;
    this.userCamera = true;
    const e = this.extent;
    const span = e ? Math.max(4, Math.hypot(e.x1 - e.x0, e.z1 - e.z0)) : 20;
    const t0 = performance.now();
    const cam = this.active;
    const ortho = cam === this.ortho;
    const fromZoom = this.ortho.zoom;
    const toZoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, fromZoom * factor));
    const off = this.persp.position.clone().sub(this.controls.target);
    const fromDist = off.length();
    const toDist = Math.min(span * 4, Math.max(1.2, fromDist / factor));
    const id = ++this.zoomGen;
    const step = () => {
      if (id !== this.zoomGen || this.disposed || this.active !== cam) return;
      const k = this.motion ? Math.min(1, (performance.now() - t0) / ZOOM_MS) : 1;
      const ease = 1 - Math.pow(1 - k, 3);
      if (ortho) {
        this.ortho.zoom = fromZoom + (toZoom - fromZoom) * ease;
        this.ortho.updateProjectionMatrix();
      } else this.persp.position.copy(this.controls.target).addScaledVector(off, (fromDist + (toDist - fromDist) * ease) / (fromDist || 1));
      this.controls.update();
      this.invalidate();
      if (k < 1) requestAnimationFrame(step);
    };
    step();
  }
  private zoomGen = 0;

  private useCamera(cam: PerspectiveCamera | OrthographicCamera): void {
    if (cam === this.active) return;
    this.active = cam;
    this.controls.object = cam;
  }

  /** The orthographic frustum from the stored isometric frame, widened to the current aspect (a resize keeps the fit). */
  private applyOrthoFrame(): void {
    const f = this.orthoFrame;
    if (!f) return;
    const aspect = this.persp.aspect || 1;
    let halfW = f.halfW;
    let halfH = f.halfH;
    if (halfW / halfH < aspect) halfW = halfH * aspect;
    else halfH = halfW / aspect;
    this.ortho.left = -halfW;
    this.ortho.right = halfW;
    this.ortho.top = halfH;
    this.ortho.bottom = -halfH;
    this.ortho.updateProjectionMatrix();
  }

  /** Move the camera to a preset; false (and nothing moves) when there is no description or no such camera part. The
   * overview presets frame the published extent of the shown levels (the floor plates), not the whole plan. */
  setPreset(preset: ScenePreset): boolean {
    const d = this.desc;
    const e = this.extent;
    if (!d || !e) return false;
    if (this.walking) {
      // the walk owns the camera: the preset is where leaving the walk returns to
      if (typeof preset !== 'string' && !d.parts.some((p) => p.id === preset.camera && p.kind === 'camera')) return false;
      this.walking.prevPreset = preset;
      return true;
    }
    const cx = (e.x0 + e.x1) / 2;
    const cz = (e.z0 + e.z1) / 2;
    const W = e.x1 - e.x0;
    const D = e.z1 - e.z0;
    // the distance at which a w x h rectangle facing the camera fills the view (the aspect of the mount counts)
    const fit = (w: number, h: number): number => Math.max(h, w / (this.persp.aspect || 1), 4) / (2 * Math.tan(rad(this.persp.fov / 2)));
    const top = Math.max(0, ...d.levels.map((l) => l.elevation_m + l.ceiling_height_m));
    // PLAN3D-POLISH-2430: the live element frames what the floor draws, in the stage less its overlays (scene-frame.contentExtent /
    // isoFitFrame / perspFit); the off-screen views (stills, skin control, thumbnails) keep the frame of before on the plates
    const live = this.opts.fit === 'content' && typeof preset === 'string' ? contentExtent(d) : null;
    if (live) this.fittedKey = extentKey(live);
    const mount = this.opts.mount;
    const insets = live ? insetFractions(this.frameInsetsPx, mount.clientWidth || 1, mount.clientHeight || 1) : NO_INSETS;
    this.zoomGen++; // PLAN3D-FURNMERGE-2434: a zoom step in flight stops at a preset
    if (typeof preset === 'string') this.userCamera = false;
    if (live && (preset === 'top' || preset === 'persp')) {
      this.useCamera(this.persp);
      this.controls.maxPolarAngle = ORBIT_MAX_POLAR;
      const p = perspFit(live, preset === 'top' ? [0, 1, 0] : PERSP_DIR, this.persp.fov, this.persp.aspect || 1, insets);
      this.persp.position.set(p.position[0], p.position[1], p.position[2] + (preset === 'top' ? 0.001 : 0));
      this.controls.target.set(p.target[0], p.target[1], p.target[2]);
    } else if (preset === 'top') {
      this.useCamera(this.persp);
      this.controls.maxPolarAngle = ORBIT_MAX_POLAR;
      this.persp.position.set(cx, top + fit(W, D) * 1.2, cz + 0.001);
      this.controls.target.set(cx, 0, cz);
    } else if (preset === 'iso') {
      this.useCamera(this.ortho);
      this.controls.maxPolarAngle = ORBIT_MAX_POLAR;
      const f = live ? isoFitFrame(live, this.persp.aspect || 1, insets) : isoFrame(e, this.persp.aspect || 1);
      this.orthoFrame = f;
      this.ortho.zoom = 1;
      this.applyOrthoFrame();
      this.ortho.position.set(f.target[0] + ISO_DIR[0] * f.dist, f.target[1] + ISO_DIR[1] * f.dist, f.target[2] + ISO_DIR[2] * f.dist);
      this.controls.target.set(f.target[0], f.target[1], f.target[2]);
    } else if (preset === 'persp') {
      this.useCamera(this.persp);
      this.controls.maxPolarAngle = ORBIT_MAX_POLAR;
      const diag = Math.hypot(W, D);
      const dist = fit(diag, diag * 0.62) * 1.45;
      this.persp.position.set(cx + PERSP_DIR[0] * dist, PERSP_DIR[1] * dist, cz + PERSP_DIR[2] * dist);
      this.controls.target.set(cx, 0, cz);
    } else {
      const body = d.parts.find((p) => p.id === preset.camera && p.kind === 'camera');
      if (!body) return false;
      this.useCamera(this.persp);
      // the body's own forward: -z turned by the part's Euler (YXZ) - the description carries [-tilt, -bearing, 0], so a
      // positive tilt looks down and bearing 0 looks north (ruling R-P4-T4-1); no separate sign rule here
      const f = new Vector3(0, 0, -1).applyEuler(new Euler(rad(body.rotation[0]), rad(body.rotation[1]), rad(body.rotation[2]), 'YXZ'));
      // a camera may look up (a negative tilt): the orbit limit that keeps the user above the floor must not clamp it
      this.controls.maxPolarAngle = Math.PI;
      this.persp.position.set(body.position[0], body.position[1], body.position[2]);
      this.controls.target.set(body.position[0] + f.x * 6, body.position[1] + f.y * 6, body.position[2] + f.z * 6);
    }
    this.preset = preset;
    this.controls.update();
    this.updateCutaway();
    this.applyCut(); // level 3: a camera preset never cuts
    this.invalidate();
    return true;
  }

  // ---- the eye-level walk (CR-029 S4): the element drives a WalkController and hands the eye pose in

  /** The perspective camera's orientation for a walk pose: yaw about y by -heading (forward = (sin h, -cos h)), then the
   * pitch about x (Euler YXZ - the description's camera convention, ruling R-P4-T4-1). */
  private walkQuaternion(p: WalkCameraPose): Quaternion {
    return new Quaternion().setFromEuler(new Euler(rad(p.pitch_deg), -rad(p.heading_deg), 0, 'YXZ'));
  }

  /** Enter the walk at `pose`: orbit controls off, the cutaway off, the perspective camera at the eye with `fov` degrees,
   * flying down from the current view over `ms` (0 = at once: the motion setting off). */
  enterWalk(pose: WalkCameraPose, fov: number, ms = WALK_ENTRY_MS): void {
    const from = this.active.position.clone();
    const fromQ = this.active.quaternion.clone();
    if (!this.walking) this.walking = { prevPreset: this.preset, fov, fly: null };
    this.walking.fov = fov;
    this.useCamera(this.persp);
    this.controls.enabled = false;
    this.persp.fov = fov;
    this.persp.near = WALK_NEAR_M;
    this.persp.updateProjectionMatrix();
    const to = new Vector3(pose.x, pose.y, pose.z);
    const toQ = this.walkQuaternion(pose);
    this.walking.fly = ms > 0 ? { from, fromQ, to, toQ, t0: performance.now(), ms } : null;
    if (!this.walking.fly) {
      this.persp.position.copy(to);
      this.persp.quaternion.copy(toQ);
    }
    this.updateCutaway();
    this.applyCut(); // level 3: the walk sees the walls full height
    this.applyTime(); // the walk's fog and exposure
    this.invalidate();
  }

  /** The eye moved (a step, a look): the camera follows at once (a running entry flight retargets). */
  setWalkPose(pose: WalkCameraPose): void {
    if (!this.walking) return;
    const fly = this.walking.fly;
    if (fly) {
      fly.to.set(pose.x, pose.y, pose.z);
      fly.toQ.copy(this.walkQuaternion(pose));
    } else {
      this.persp.position.set(pose.x, pose.y, pose.z);
      this.persp.quaternion.copy(this.walkQuaternion(pose));
    }
    this.invalidate();
  }

  setWalkFov(fov: number): void {
    if (!this.walking) return;
    this.walking.fov = fov;
    this.persp.fov = fov;
    this.persp.updateProjectionMatrix();
    this.invalidate();
  }

  /** Leave the walk: the orbit controls, the camera and the preset the walk started from (or the one set meanwhile). */
  exitWalk(): void {
    const w = this.walking;
    if (!w) return;
    this.walking = null;
    this.controls.enabled = true;
    this.persp.fov = 50;
    this.persp.near = 0.05;
    this.persp.updateProjectionMatrix();
    this.cutAzimuth = Number.NaN; // the cutaway is decided afresh for the restored view
    this.interior = null;
    if (!this.setPreset(w.prevPreset)) this.setPreset('iso');
    this.applyTime();
  }

  get isWalking(): boolean {
    return this.walking !== null;
  }

  /** The point of the horizontal plane at height `y` under a client point (tap-to-walk), or null when the ray misses it. */
  floorPoint(clientX: number, clientY: number, y: number): [number, number] | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    this.active.updateMatrixWorld();
    this.raycaster.setFromCamera(new Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1), this.active);
    const { origin, direction } = this.raycaster.ray;
    if (Math.abs(direction.y) < 1e-6) return null;
    const t = (y - origin.y) / direction.y;
    if (!(t > 0) || t > 500) return null;
    return [origin.x + direction.x * t, origin.z + direction.z * t];
  }

  /** What the eye looks at (the centre of the view) within `maxDistance` metres: the device under the crosshair, for Enter
   * (section 4.2) and the crosshair hint (LOOK_SPEC section 9: within 3.5 m). */
  pickCentre(maxDistance = Infinity): SceneHit | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    return this.pick(rect.left + rect.width / 2, rect.top + rect.height / 2, maxDistance);
  }

  /** What is under a client point and where the ray met it (scene metres): the touch walk walks to the foot of a tapped
   * thing and opens a long-pressed device (CR-029 S5-A). The same pick as a click; null = nothing (or an opaque floor). */
  pickAt(clientX: number, clientY: number, maxDistance = Infinity): (SceneHit & { point: Vec3 }) | null {
    const hit = this.pick(clientX, clientY, maxDistance);
    return hit ? { ...hit, point: [this.lastHitPoint.x, this.lastHitPoint.y, this.lastHitPoint.z] } : null;
  }

  /** Host pixels of a scene point (null behind the camera). */
  projectPoint(p: Vec3): { x: number; y: number } | null {
    this.active.updateMatrixWorld();
    const v = new Vector3(p[0], p[1], p[2]).project(this.active);
    if (v.z > 1) return null;
    const w = this.opts.mount.clientWidth;
    const h = this.opts.mount.clientHeight;
    return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h };
  }

  private readonly projSize = new Vector2();
  private readonly projV = new Vector3();
  /** PERF3D-295: projectPoint for many points at once, for the element's per-frame label layout - the camera's matrices once,
   * one scratch vector, and the size the canvas was last sized to (resize(): the mount's CSS box, kept current by the element's
   * ResizeObserver) instead of reading the mount's box per point: that read forced a style and layout pass in the middle of the
   * label writes, on every drawn frame. `out[i]` is null behind the camera. */
  projectPoints(points: readonly Vec3[]): ({ x: number; y: number } | null)[] {
    this.active.updateMatrixWorld();
    this.renderer.getSize(this.projSize);
    const w = this.projSize.x;
    const h = this.projSize.y;
    const v = this.projV;
    return points.map((p) => {
      v.set(p[0], p[1], p[2]).project(this.active);
      return v.z > 1 ? null : { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h };
    });
  }

  // ---- the cutaway (level 2): walls between the camera and the interior keep CUTAWAY_HEIGHT_M

  /** The azimuth the cutaway should follow now: the quantised camera azimuth from an overview above the ceilings, or
   * null (nothing cut) at level 1, from a camera preset, or from a camera that dropped below the top of the scene. */
  private wantedCutAzimuth(): number | null {
    const e = this.extent;
    if (this.walking || this.quality !== 2 || !e || typeof this.preset !== 'string') return null; // the walk sees walls full height (section 4.6)
    const cam = this.active.position;
    if (cam.y <= e.y1) return null;
    // PLAN3D-POLISH-2430: the view direction (camera - orbit target), not the bearing from the extent's centre - the live fit slides
    // the target off the centre (the free part of the stage), and the overview's azimuth must stay the preset's own (45 deg for iso)
    const t = this.controls.target;
    const off = Math.hypot(cam.x - t.x, cam.z - t.z);
    if (off < 0.5) return null; // straight above: no side faces the camera
    return quantiseAzimuth(azimuthDeg(cam.x, cam.z, t.x, t.z));
  }

  /** Write a part's box: the kept box of a cut, its own box again, or - hidden (h = 0) - a point parked at `y` (one
   * metre under its level's floor), so it neither draws, nor shadows, nor takes a click. */
  private writeBox(pl: Placed, y: number, h: number): void {
    const p = pl.part;
    const q = new Quaternion().setFromEuler(new Euler(rad(p.rotation[0]), rad(p.rotation[1]), rad(p.rotation[2]), 'YXZ'));
    const hidden = h <= 0;
    const pos = new Vector3(p.position[0], y, p.position[2]);
    const scl = hidden ? new Vector3(1e-4, 1e-4, 1e-4) : new Vector3(Math.max(p.size[0], 1e-3), Math.max(h, 1e-3), Math.max(p.size[2], 1e-3));
    if (pl.obj instanceof InstancedMesh) {
      pl.obj.setMatrixAt(pl.index, new Matrix4().compose(pos, q, scl));
      pl.obj.instanceMatrix.needsUpdate = true;
    } else {
      pl.obj.position.copy(pos);
      pl.obj.scale.copy(scl);
    }
  }

  /** STUDIO-ROOM-OCCLUDE: the room the room card focuses (its zone id; null = none). While it is set, the walls standing between the
   * eye and the room's floor are cut like the cutaway's (CUTAWAY_HEIGHT_M, with the section caps at level 2; lower when a sight line
   * passes lower through them) at levels 1 and 2, from every orbit pose (scene-frame.sightCut): the room stays in sight and
   * clickable after the focus has moved the camera to it. At level 3, which cuts every wall with one section plane, the plane comes
   * down instead as far as the room's sight lines need (sightClearY), never under SIGHT_PLANE_MIN_M. Not in the walk, not from a
   * camera's own view. */
  setFocusRoom(id: string | null): void {
    if (id === this.focusRoomId) return;
    this.focusRoomId = id;
    this.invalidate();
  }

  /** The sight cut wanted now: the focused room's plate and where its sight lines end, keyed by the room and the eye quantised to
   * SIGHT_STEP_M (perspective) or the view direction (orthographic), so a still camera decides it once; null = none. */
  private wantedSight(): { key: string; room: ScenePart; eyeOf: (p: Vec3) => Vec3 } | null {
    const id = this.focusRoomId;
    const d = this.desc;
    if (!id || !d || this.walking || typeof this.preset !== 'string') return null;
    if (this.focusPlate?.desc !== d || this.focusPlate.id !== id) this.focusPlate = { desc: d, id, part: d.parts.find((p) => p.kind === 'room' && p.userData.id === id && !!p.polygon?.length) ?? null };
    const room = this.focusPlate.part;
    if (!room) return null; // the room is not drawn (another level, the rooms layer off)
    const cam = this.active.position;
    if (this.active === this.ortho) {
      const t = this.controls.target;
      const dir = new Vector3().subVectors(cam, t);
      const far = dir.length();
      if (far < 1e-6) return null;
      dir.divideScalar(far);
      const q = (v: number) => Math.round(v * 400);
      return { key: `${id}|o|${q(dir.x)},${q(dir.y)},${q(dir.z)}`, room, eyeOf: (p) => [p[0] + dir.x * far, p[1] + dir.y * far, p[2] + dir.z * far] };
    }
    const q = (v: number) => Math.round(v / SIGHT_STEP_M);
    const eye: Vec3 = [cam.x, cam.y, cam.z];
    return { key: `${id}|p|${q(cam.x)},${q(cam.y)},${q(cam.z)}`, room, eyeOf: () => eye };
  }

  /** Apply the cutaway for the camera's azimuth, and the focused room's sight cut for the eye, when either changed since the last
   * application: the parts that leave the set get their original box back, the parts that enter it are clipped (or hidden, scaled to
   * nothing). */
  private updateCutaway(): void {
    const az = this.wantedCutAzimuth();
    const sight = this.wantedSight();
    const sk = sight ? sight.key : null;
    if (az === this.cutAzimuth && sk === this.sightKey) return;
    this.cutAzimuth = az;
    this.sightKey = sk;
    const d = this.desc;
    if (!d || !this.extent) return;
    if (this.quality === 3) {
      this.setSightPlane(sight ? this.sightPlaneFor(d, sight.room, sight.eyeOf) : null);
      return; // level 3 has no part-wise cutaway: its section plane cuts
    }
    const next = new Map<string, number>(az === null ? [] : cutawayIds(d, az, this.extent).map((id): [string, number] => [id, CUTAWAY_HEIGHT_M]));
    if (sight) for (const [id, h] of sightCut(d, sight.room, sight.eyeOf)) next.set(id, Math.min(h, next.get(id) ?? CUTAWAY_HEIGHT_M));
    if (next.size === this.cutNow.size && [...next].every(([id, h]) => this.cutNow.get(id) === h)) return; // the same cut: nothing moves
    const elevation = new Map(d.levels.map((l) => [l.id, l.elevation_m]));
    for (const id of this.cutNow.keys()) {
      if (next.has(id)) continue;
      const pl = this.placed.get(id);
      if (pl) this.writeBox(pl, pl.part.position[1], pl.part.size[1]);
    }
    for (const [id, h] of next) {
      if (this.cutNow.get(id) === h) continue;
      const pl = this.placed.get(id);
      if (!pl) continue;
      const box = cutBox(pl.part, elevation.get(pl.part.level_id ?? '') ?? 0, h);
      if (box) this.writeBox(pl, box.y, box.h);
      else this.writeBox(pl, (elevation.get(pl.part.level_id ?? '') ?? 0) - 1, 0);
    }
    this.cutNow = next;
    this.rebuildCaps(elevation);
    if (this.sun) this.sun.shadow.needsUpdate = true;
    this.markShadows(); // the cut walls and their caps cast differently
    if (this.selectedId) this.setSelected(this.selectedId); // the outline follows the cut
  }

  /** STUDIO-ROOM-OCCLUDE (level 3): where the section plane must stand for the focused room's sight lines - under the setting's
   * height only when a wall or an opening keeps a sight line there, SIGHT_MARGIN_M under that line in SIGHT_CUT_STEP_M steps, never
   * under SIGHT_PLANE_MIN_M over the top level's floor; null = the setting's height (nothing in the way, or the room is not on the top
   * level the plane cuts). */
  private sightPlaneFor(d: SceneDescription, room: ScenePart, eyeOf: (p: Vec3) => Vec3): number | null {
    const top = d.levels.length ? [...d.levels].sort((a, b) => b.elevation_m - a.elevation_m || (a.id < b.id ? -1 : 1))[0] : null;
    if (!top || room.level_id !== top.id || !this.real.sectionCut) return null;
    const base = sectionCutY(top, this.real.wallCut);
    const clear = Math.round(Math.floor((sightClearY(d, room, eyeOf) - SIGHT_MARGIN_M) / SIGHT_CUT_STEP_M + 1e-9) * SIGHT_CUT_STEP_M * 1000) / 1000;
    return clear >= base ? null : Math.max(top.elevation_m + SIGHT_PLANE_MIN_M, clear);
  }

  private setSightPlane(y: number | null): void {
    if (y === this.sightPlaneY) return;
    this.sightPlaneY = y;
    this.applyCut();
    this.invalidate();
  }

  /** The section plane's height now (tests): the setting's, or lower for a focused room (null below level 3 or without a cut). */
  sectionPlaneY(): number | null {
    return this.cutPlanes ? this.clipPlane.constant : null;
  }

  /** The section caps: a thin dark box (map-structure) on top of every cut wall - the architectural convention that a
   * cut face reads as ink. One instanced box; none when nothing is cut. */
  private rebuildCaps(elevation: Map<string, number>): void {
    if (this.caps) {
      this.root.remove(this.caps);
      this.caps.dispose();
      this.caps = null;
    }
    // a wall the sight cut hides altogether (height 0, or a base above its cut) shows no cap
    const walls = [...this.cutNow.keys()].sort().map((id) => this.placed.get(id)).filter((pl): pl is Placed => !!pl && pl.part.kind === 'wall' && !!cutBox(pl.part, elevation.get(pl.part.level_id ?? '') ?? 0, this.cutNow.get(pl.part.id)));
    if (!walls.length || this.quality !== 2) return;
    const mesh = new InstancedMesh(this.unitBox, this.material(STRUCTURE_TOKEN, 1, false, 'floor'), walls.length);
    const m = new Matrix4();
    const q = new Quaternion();
    const e = new Euler();
    walls.forEach((pl, i) => {
      const p = pl.part;
      const top = (elevation.get(p.level_id ?? '') ?? 0) + (this.cutNow.get(p.id) ?? CUTAWAY_HEIGHT_M);
      q.setFromEuler(e.set(rad(p.rotation[0]), rad(p.rotation[1]), rad(p.rotation[2]), 'YXZ'));
      m.compose(new Vector3(p.position[0], top + CAP_HEIGHT_M / 2 - 0.004, p.position[2]), q, new Vector3(p.size[0] + 0.004, CAP_HEIGHT_M, p.size[2] + 0.004));
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    mesh.name = 'caps';
    mesh.castShadow = true;
    this.caps = mesh;
    this.root.add(mesh);
  }

  /** The ids the cutaway holds now (tests). */
  cutawayNow(): string[] {
    return [...this.cutNow.keys()].sort();
  }

  /** How many times the parts were realised since the view was made (tests: a fade step adds none). */
  get buildCount(): number {
    return this.builds;
  }

  // ---- picking

  /** STUDIO-ROOM-OCCLUDE: whether a hit lies on the part of a mesh the level-3 section plane cuts away. The ray caster knows nothing
   * of clipping planes, so a click on a room seen over a cut wall met the wall's invisible upper part (the selected room could not
   * be clicked again to clear it): such a hit on the structure is passed over (pick, SECTION_PICK_KINDS), as the eye passes over it. */
  private clippedAway(o: Object3D, at: Vector3): boolean {
    const planes = this.cutPlanes;
    if (!planes) return false;
    const m = (o as { material?: { clippingPlanes?: Plane[] | null } | { clippingPlanes?: Plane[] | null }[] }).material;
    const mats = Array.isArray(m) ? m : m ? [m] : [];
    return mats.some((x) => !!x.clippingPlanes?.some((pl) => planes.includes(pl) && pl.distanceToPoint(at) < -1e-4));
  }

  /** Where the ray of the last successful pick met its part (scene metres): read by pickAt. */
  private lastHitPoint = new Vector3();

  private pick(clientX: number, clientY: number, maxDistance = Infinity): SceneHit | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    this.raycaster.setFromCamera(new Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1), this.active);
    const targets = [...this.lookup.keys()].filter((o) => o.visible); // the raycaster does not skip hidden objects
    for (const hit of this.raycaster.intersectObjects(targets, false)) {
      if (hit.distance > maxDistance) return null;
      const parts = this.lookup.get(hit.object);
      if (!parts) continue;
      // a merged level-3 mesh carries the first triangle of each part: the face's part by binary search
      const ranges = hit.object.userData.ranges as Uint32Array | undefined;
      let index = hit.instanceId ?? 0;
      if (ranges && hit.instanceId === undefined && hit.faceIndex !== undefined && hit.faceIndex !== null) {
        let lo = 0;
        let hi = ranges.length - 1;
        while (lo < hi) {
          const mid = (lo + hi + 1) >> 1;
          if (ranges[mid] <= hit.faceIndex) lo = mid;
          else hi = mid - 1;
        }
        index = lo;
      }
      const part = parts[index];
      if (!part) continue;
      // STUDIO-ROOM-OCCLUDE: the part of a wall (or of an opening in it) the level-3 section plane cut away takes no click
      if (SECTION_PICK_KINDS.has(part.kind) && this.clippedAway(hit.object, hit.point)) continue;
      if (part.kind === 'floor') {
        if (this.plateOpacity(part) < 1) continue; // a translucent upper plate: the click goes on to the level below
        return null; // an opaque plate: an empty click
      }
      this.lastHitPoint.copy(hit.point);
      return { id: part.userData.id, kind: part.userData.kind, partId: part.id };
    }
    return null;
  }

  private onDown = (e: PointerEvent) => {
    if (!e.isPrimary) return; // a second finger pinches, it never starts a click
    this.pressed = { x: e.clientX, y: e.clientY, id: e.pointerId };
  };

  private onUp = (e: PointerEvent) => {
    const p = this.pressed;
    if (!p || e.pointerId !== p.id) return;
    this.pressed = null;
    if (e.button !== 0 || Math.hypot(e.clientX - p.x, e.clientY - p.y) > CLICK_SLOP_PX) return; // a drag orbits, it never selects
    this.opts.onSelect(this.pick(e.clientX, e.clientY), e.clientX, e.clientY);
  };

  /** The browser took the pointer (a scroll, a system gesture): no click follows. */
  private onCancel = (e: PointerEvent) => {
    if (this.pressed?.id === e.pointerId) this.pressed = null;
  };

  private onMove = (e: PointerEvent) => {
    if (this.pressed || e.pointerType === 'touch' || !e.isPrimary) return;
    const hit = this.pick(e.clientX, e.clientY);
    const key = hit ? hit.partId : null;
    if (key === this.lastHover) return; // the same part, or still nothing: no event
    this.lastHover = key;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.opts.onHover(hit, e.clientX - rect.left, e.clientY - rect.top);
  };

  private onLeave = () => {
    if (this.lastHover === null) return; // the null hover goes out once
    this.lastHover = null;
    this.opts.onHover(null, 0, 0);
  };

  // ---- frames: on demand (a change schedules one frame; damping keeps scheduling until it settles), or continuous

  /** Schedule one frame (several calls before it runs collapse into one). While the loop is paused nothing is scheduled. */
  invalidate = (): void => {
    if (this.disposed || this.raf || this.paused) return;
    this.raf = requestAnimationFrame(this.frame);
  };

  /**
   * CR-029 S5-B: stop the frame loop (`true`) or start it again (`false`). Paused, a frame already waiting is cancelled and
   * every later `invalidate` - a state push, a resize, a texture arriving, the sun's minute tick, continuous mode - only
   * records that something changed: no frame is drawn, no GPU work is done, until the loop resumes, which draws exactly one
   * frame that shows everything that changed meanwhile (and continues if the view is continuous or still easing). The canvas
   * keeps its last picture on screen. An explicit capture or export draws on request, paused or not.
   */
  setPaused(on: boolean): void {
    if (this.disposed || on === this.paused) return;
    this.paused = on;
    if (on) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
      this.windowStart = 0; // the next burst measures afresh
      this.windowFrames = 0;
    } else this.invalidate();
  }

  get isPaused(): boolean {
    return this.paused;
  }

  /** Render every frame (the fps measurement of the live spec) or only on change (the default). */
  setContinuous(on: boolean): void {
    this.continuous = on;
    this.windowStart = 0;
    this.windowFrames = 0;
    this.invalidate();
  }

  resize(): void {
    const w = this.opts.mount.clientWidth || 1;
    const h = this.opts.mount.clientHeight || 1;
    this.renderer.setSize(w, h);
    this.post?.setSize(w, h);
    this.persp.aspect = w / h;
    this.persp.updateProjectionMatrix();
    this.applyOrthoFrame();
    this.refit(); // the live fit follows the stage until the person moves the camera
    this.invalidate();
  }

  private frame = () => {
    this.raf = 0;
    if (this.disposed) return;
    // the walk owns the camera (orbit controls off; update() would turn it to the orbit target): only the entry flight moves it here
    const flying = this.walking ? this.stepFly() : this.controls.update(); // true while damping still moves the camera
    const animating = this.stepAnims();
    const easing = this.stepInterior();
    const glowing = this.realBuilt?.glow?.tick(performance.now(), this.motion) ?? false; // PLAN3D-REALISM-2432
    const moving = flying || animating || easing || glowing;
    if (this.hideSmall) {
      const show = this.walking ? true : this.active === this.ortho ? this.ortho.top / (this.ortho.zoom || 1) < HIDE_SMALL_DISTANCE_M / 2 : this.persp.position.distanceTo(this.controls.target) < HIDE_SMALL_DISTANCE_M;
      for (const g of this.smallGroups) {
        if (g.visible === show) continue;
        g.visible = show;
        this.markShadows(); // a hidden caster leaves the shadow map
      }
    }
    this.updateCutaway();
    this.drawFrame();
    this.opts.onDraw?.();
    this.frames++;
    const now = performance.now();
    if (!this.windowStart) this.windowStart = now;
    this.windowFrames++;
    if (now - this.windowStart >= 1000) {
      this.fps = Math.round((this.windowFrames * 1000) / (now - this.windowStart));
      this.windowStart = now;
      this.windowFrames = 0;
    }
    const more = moving || this.continuous;
    // the counters go out at most once a second while frames run, and once more when they stop
    if (!more || now - this.lastReport >= 1000) {
      this.lastReport = now;
      this.opts.onFrame(this.frames, this.fps);
    }
    if (more) this.invalidate();
    else {
      this.windowStart = 0; // the next burst measures afresh
      this.windowFrames = 0;
    }
  };

  /** Render the frame: through the post chain at level 3 once it loaded, else straight (levels 1-2 always straight). The
   * lamp pool follows the camera by distance bucket (no change: no work). */
  /**
   * PLAN3D-POLISH-2430 (the sky arc): seen from the overview height in perspective, the exterior's fixed rings showed as an arc
   * across the top of the frame - the sky dome's ground / sky seam (a circle at y 0 round the building), the 55 m hill band and
   * the ground disc's fading rim. In perspective the dome now follows the camera (its seam is the true horizon: a straight line at
   * eye level, out of frame from above), the hill band shows only near eye level (the walk, a low orbit) and the ground disc
   * grows so its rim lies past the frame's top ray. The orthographic overview keeps the exterior as built (nothing changes there).
   */
  private followSky(): void {
    const ext = this.exterior;
    if (!ext) return;
    const home = (ext.root.userData.home ??= { dome: ext.dome.position.clone(), band: ext.band.position.clone(), bandH: (ext.band.geometry as { parameters?: { height?: number } }).parameters?.height ?? 7 }) as { dome: Vector3; band: Vector3; bandH: number };
    // PLAN3D-FURNMERGE-2434: the studio backdrop holds in every orbit view - no hill band, the ground a plinth just past the
    // building (this per-frame pass showed the band and grew the disc to the horizon in perspective, over the dark gradient)
    const studio = this.real.backdrop === 'studio' && !this.walking;
    const discScale = studio ? STUDIO.discScale : 1;
    const cam = this.active.position;
    if (this.active !== this.persp || studio) {
      ext.dome.position.copy(this.active === this.persp ? cam : home.dome);
      ext.band.position.copy(home.band);
      ext.band.visible = !studio;
      ext.disc.scale.setScalar(discScale);
      return;
    }
    ext.dome.position.set(cam.x, cam.y, cam.z);
    const ground = home.band.y - home.bandH / 2;
    const height = cam.y - ground;
    ext.band.visible = height < home.bandH * 2.5 && this.real.backdrop !== 'studio'; // (the walk under a studio sky: no hills)
    ext.band.position.set(cam.x, home.band.y, cam.z);
    // the ground under the frame's top ray: its distance from the camera (the horizon in view: the dome's reach)
    const dir = this.persp.getWorldDirection(SKY_TMP);
    const pitch = Math.asin(Math.max(-1, Math.min(1, -dir.y)));
    const top = pitch - rad(this.persp.fov / 2);
    const reach = top > 0.02 && height > 0 ? Math.min(380, height / Math.tan(top)) : 380;
    const g = (ext.disc.geometry as { parameters?: { width?: number } }).parameters?.width ?? 1;
    const off = Math.hypot(cam.x - ext.disc.position.x, cam.z - ext.disc.position.z);
    // the alpha map is opaque to 55 % of the radius: that much must reach past the top ray's ground point
    const want = (reach + off) / 0.55 / (g / 2);
    ext.disc.scale.setScalar(Math.max(discScale, Math.min(want, 800 / (g / 2))));
  }

  private drawFrame(): void {
    if (this.quality === 3) {
      this.followSky();
      const c = this.active.position;
      const lamps = this.desc?.real?.lamps ?? [];
      if (lamps.length > MAX_GLOW_LIGHTS && poolLamps(lamps, [c.x, c.y, c.z], MAX_GLOW_LIGHTS).map((l) => l.id).join(',') !== this.poolKey) this.applyLamps();
      this.renderer.info.reset();
      this.renderer.info.autoReset = false;
      if (this.post) {
        this.post.setCamera(this.active);
        this.post.draw();
      } else this.renderer.render(this.scene, this.active);
      this.lastFrameInfo = { calls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles };
      this.renderer.info.autoReset = true;
      return;
    }
    this.renderer.render(this.scene, this.active);
  }

  /** The walk's interior fill eases toward the room's daylight (dt x 3, LOOK_SPEC section 8); true while it moves. */
  private interiorAt = 0;
  private stepInterior(): boolean {
    const i = this.interior;
    if (!i || this.quality !== 3) return false;
    const now = performance.now();
    const dt = this.interiorAt ? Math.min(0.1, (now - this.interiorAt) / 1000) : 0.016;
    this.interiorAt = now;
    if (Math.abs(i.target - i.value) < 0.01) {
      this.interiorAt = 0;
      return false;
    }
    i.value += (i.target - i.value) * Math.min(1, dt * 3);
    const S = LOOK_STYLES[this.real.style].rig;
    const inside = (S.interiorFill[0] + (S.interiorFill[1] - S.interiorFill[0]) * i.value) * 0.7;
    if (this.rig) this.rig.hemi.intensity = this.recipe.hemiIntensity * S.hemiScale * inside;
    this.scene.environmentIntensity = (S.envNight + (S.envDay - S.envNight) * this.recipe.day) * inside;
    return true;
  }

  /** One step of the walk-entry flight (ease-in-out quad on the position, slerp on the orientation); true while it runs. */
  private stepFly(): boolean {
    const fly = this.walking?.fly;
    if (!fly) return false;
    const t = Math.min(1, (performance.now() - fly.t0) / fly.ms);
    const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    this.persp.position.lerpVectors(fly.from, fly.to, e);
    this.persp.quaternion.slerpQuaternions(fly.fromQ, fly.toQ, e);
    if (t >= 1 && this.walking) this.walking.fly = null;
    return t < 1;
  }

  /** Draw the main frame now instead of at the next animation frame (after a thumbnail pass used the canvas corner:
   * the picture on screen is whole again before the browser paints). A pending frame is folded into this one. */
  redrawNow(): void {
    if (this.disposed || this.paused) return; // paused: the resume draws the frame
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.frame();
  }

  /** The view as drawn now, as a PNG data URL (a frame is rendered first, so the buffer is current). */
  capture(): string {
    if (!this.walking) this.controls.update();
    this.updateCutaway();
    this.drawFrame();
    return this.renderer.domElement.toDataURL('image/png');
  }

  /**
   * A small isometric picture of one level of a description (the thumbnail strip): the level's parts realised again
   * from the same list into a scratch scene with plain lights, framed by levelExtent on the isometric camera, drawn
   * into a render target and read back. Deterministic for a description, a level and the quality; null without a
   * level or when the readback failed.
   */
  renderThumbnail(desc: SceneDescription, levelId: string, width = THUMB_W, height = THUMB_H): string | null {
    const parts = desc.parts.filter((p) => p.level_id === levelId && p.kind !== 'cone' && p.shape !== 'sprite' && p.shape !== 'light');
    if (!desc.levels.some((l) => l.id === levelId)) return null;
    const one: SceneDescription = { ...desc, levels: desc.levels.filter((l) => l.id === levelId), parts };
    const built = this.realise(parts, one, true); // the strip is a silhouette: never the realistic graph
    const scene = new Scene();
    scene.add(built.root);
    if (this.quality >= 2) {
      scene.add(this.night ? new HemisphereLight(NIGHT_HEMI_SKY, NIGHT_HEMI_GROUND, NIGHT_HEMI_INTENSITY) : new HemisphereLight(HEMI_SKY, HEMI_GROUND, HEMI_INTENSITY));
      const sun = this.night ? new DirectionalLight(NIGHT_MOON_COLOR, NIGHT_MOON_INTENSITY) : new DirectionalLight(SUN_COLOR, SUN_INTENSITY);
      sun.position.set(SUN_DIR[0] * 50, SUN_DIR[1] * 50, SUN_DIR[2] * 50);
      scene.add(sun);
    } else {
      scene.add(this.night ? new AmbientLight(NIGHT_AMBIENT, 0.7) : new AmbientLight(0xffffff, 1.6));
      const sun = this.night ? new DirectionalLight(NIGHT_MOON_COLOR, 0.5) : new DirectionalLight(0xffffff, 1.4);
      sun.position.set(1, 2, 1.2);
      scene.add(sun);
    }
    // Drawn into the bottom-left corner of the main canvas (a scissored viewport) and copied out: three applies the
    // output colour space and the tone mapping only when it draws to the canvas - a render target reads back linear
    // and comes out far darker than the view. The element redraws the main frame right after its thumbnail pass
    // (redrawNow), before the browser paints, so the corner never shows. A narrow canvas hosts a smaller picture: the
    // frame is fitted to the clamped size, so the level is never squashed.
    const canvasEl = this.renderer.domElement;
    const ratio = this.renderer.getPixelRatio();
    const { w, h } = clampThumb(width, height, canvasEl.width / ratio, canvasEl.height / ratio);
    if (w < 8 || h < 8) {
      this.disposeGroup(built.root);
      return null; // the canvas is too small to host it
    }
    const f = isoFrame(levelExtent(desc, levelId), w / h);
    const cam = new OrthographicCamera(-f.halfW, f.halfW, f.halfH, -f.halfH, 0.05, 4000);
    cam.position.set(f.target[0] + ISO_DIR[0] * f.dist, f.target[1] + ISO_DIR[1] * f.dist, f.target[2] + ISO_DIR[2] * f.dist);
    cam.lookAt(f.target[0], f.target[1], f.target[2]);
    cam.updateProjectionMatrix();
    let url: string | null = null;
    const shadows = this.renderer.shadowMap.enabled;
    try {
      this.renderer.shadowMap.enabled = false; // the sun here has no shadow camera; the strip is a silhouette
      this.renderer.setScissorTest(true);
      this.renderer.setScissor(0, 0, w, h);
      this.renderer.setViewport(0, 0, w, h);
      this.renderer.render(scene, cam);
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        // the viewport's origin is the canvas's bottom-left; as an image the canvas is upright
        ctx.drawImage(canvasEl, 0, canvasEl.height - h * ratio, w * ratio, h * ratio, 0, 0, w, h);
        url = canvas.toDataURL('image/png');
      }
    } catch (err) {
      console.warn('sw-plan-3d: thumbnail failed', err);
    } finally {
      this.renderer.setScissorTest(false);
      this.renderer.setViewport(0, 0, canvasEl.width / ratio, canvasEl.height / ratio);
      this.renderer.shadowMap.enabled = shadows;
      this.disposeGroup(built.root);
      this.invalidate(); // the main view draws its next frame from a clean state
    }
    return url;
  }

  /** The glTF of the scene as drawn, without the selection outline (exported from a copy of the root). */
  async exportGltf(): Promise<Record<string, unknown>> {
    const copy = new Group();
    for (const child of this.root.children) if (child !== this.outline) copy.add(child.clone());
    const out = await new GLTFExporter().parseAsync(copy, { binary: false, onlyVisible: false });
    return out as Record<string, unknown>;
  }

  dispose(): void {
    this.disposed = true;
    disposeAoUniforms(this.aoUniforms); // PLAN3D-REALISM2-2433
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.onDown);
    canvas.removeEventListener('pointerup', this.onUp);
    canvas.removeEventListener('pointermove', this.onMove);
    canvas.removeEventListener('pointerleave', this.onLeave);
    canvas.removeEventListener('pointercancel', this.onCancel);
    canvas.removeEventListener('webglcontextrestored', this.onRestored);
    this.controls.removeEventListener('change', this.invalidate);
    this.controls.removeEventListener('start', this.onUserCamera);
    this.controls.dispose();
    window.clearTimeout(this.realRebuildTimer);
    this.clear();
    this.post?.dispose();
    this.realMats?.dispose();
    this.realModels?.dispose();
    this.envTarget?.dispose();
    this.pmrem?.dispose();
    for (const { material } of this.materials.values()) material.dispose();
    for (const light of this.glowPool) light.dispose();
    if (this.aoMaterial) {
      this.aoMaterial.map?.dispose();
      this.aoMaterial.dispose();
    }
    this.outlineMaterial.dispose();
    this.boxEdges.dispose();
    this.unitBox.dispose();
    this.unitCylinder.dispose();
    this.unitPlane.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    canvas.remove();
  }
}

/**
 * The control image of a floor skin (CR-006 2a, skin-control.ts): the description drawn by a fresh level-2 view of a
 * fixed size and pixel ratio 1 on an off-screen mount, the isometric preset framed on the description's own extent
 * (a fixed camera matrix for a given geometry), the transparent canvas flattened on a fixed backdrop. A new view per
 * call - nothing of the viewer's orbit, zoom, quality choice or fallback reaches the picture - disposed at once (its
 * WebGL context released). Null when WebGL or the 2D copy fails.
 */
export function renderControlImage(desc: SceneDescription, color: (token: string) => string, width: number, height: number, backdrop: string): string | null {
  const mount = document.createElement('div');
  mount.setAttribute('aria-hidden', 'true');
  mount.dataset.skinControl = '';
  mount.style.cssText = `position:fixed;left:${-(width + 64)}px;top:0;width:${width}px;height:${height}px;overflow:hidden;pointer-events:none;`;
  document.body.appendChild(mount);
  let view: SceneView | null = null;
  try {
    view = new SceneView({ mount, color, onSelect: () => undefined, onHover: () => undefined, onFrame: () => undefined, quality: 2, pixelRatio: 1 });
    view.setDescription(desc);
    if (!view.setPreset('iso')) return null;
    view.capture(); // renders the frame; the drawing buffer is read below in the same task
    const src = view.renderer.domElement;
    if (src.width !== width || src.height !== height) return null;
    const out = document.createElement('canvas');
    out.width = width;
    out.height = height;
    const ctx = out.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = backdrop;
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(src, 0, 0);
    return out.toDataURL('image/png');
  } catch (err) {
    console.warn('sw-plan-3d: control image failed', err);
    return null;
  } finally {
    view?.dispose();
    mount.remove();
  }
}
