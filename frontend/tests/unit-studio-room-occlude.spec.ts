import { test, expect } from '@playwright/test';
import type { GeometryDoc } from '../src/map/geometry';
import { buildScene, type SceneDescription, type ScenePart, type Vec3 } from '../src/map/scene-builder';
import { CUTAWAY_HEIGHT_M, ISO_DIR, PERSP_DIR, SIGHT_MARGIN_M, contentExtent, cutBox, cutawayIds, footprintReach, insetFractions, perspFit, quantiseAzimuth, roomSightPoints, sceneExtent, segmentHitsBox, sightClearY, sightCut, sightCutIds } from '../src/map/scene-frame';
import { focusPose } from '../src/map/room-focus';

// STUDIO-ROOM-OCCLUDE (AT-STUDIO-ROOM-OCCLUDE-1): the sight cut of a focused room - the walls standing between the eye and the room's
// floor are lowered like the cutaway's, so the room the room card focuses stays in sight and clickable. Pure maths over the
// description (design rule 4), node only. The DOM side is evidence-studio-room-occlude.spec.ts (the live floor map, three sizes).
//   npx playwright test -c playwright.unit.config.ts tests/unit-studio-room-occlude.spec.ts

type P = [number, number];
const wall = (id: string, polyline: P[], level = 'L0', extra: Record<string, unknown> = {}) => ({ id, level_id: level, polyline, thickness_m: 0.2, height_m: null, base_z_m: 0, kind: 'interior', confidence: 1, source: 'manual', locked: false, external_ids: {}, ...extra });
const opening = (id: string, wall_id: string, kind: string, width_m: number, height_m: number, sill_m: number, t = 0.5) => ({ id, wall_id, t, kind, width_m, height_m, sill_m, swing: kind === 'door' ? 'left' : 'none', hinge: 'start', anchor_ref: null, confidence: 1, source: 'manual', external_ids: {} });
const ROOM = 'z-occl';
const CLOSET = 'z-closet';

/** Plan studio 4's floor (evidence-plan-studio-4.spec.ts): 1600 x 1200 px at 1 cm a pixel, four 3 m walls, the small room of live map 2
 * against the west wall, a lower level. `extra` adds openings. */
function studio4(extraOpenings: ReturnType<typeof opening>[] = []): SceneDescription {
  const doc = {
    schema_version: '2.0', plan_version_id: 'v', floor_id: 'f', source: { sha256: '', file_name: 'plan.png', mime: 'image/png', page: 1 },
    dimensions: { width_px: 1600, height_px: 1200, scale_m_per_px: 0.01, calibration: { status: 'measured', method: 'manual', pairs: [], residual_pct: null, reason: null } },
    transform: { rotation: 0, crop: null },
    levels: [
      { id: 'L0', name: 'ראשי', elevation_m: 0, ceiling_height_m: 3, is_default: true },
      { id: 'L1', name: 'תחתון', elevation_m: -1.2, ceiling_height_m: 6, is_default: false },
    ],
    walls: [wall('n', [[0.1, 0.1], [0.9, 0.1]]), wall('e', [[0.9, 0.1], [0.9, 0.6]]), wall('s', [[0.9, 0.6], [0.1, 0.6]]), wall('w', [[0.1, 0.6], [0.1, 0.1]]), wall('lw', [[0.2, 0.9], [0.8, 0.9]], 'L1', { kind: 'low', height_m: 1 })],
    openings: [opening('dr', 'n', 'door', 0.9, 2.1, 0), opening('wn', 'e', 'window', 1.2, 1.2, 0.9), opening('ps', 's', 'passage', 1.0, 2.1, 0), ...extraOpenings],
    rooms: [], objects: [], circuits: [], connectors: [], labels: [], groups: [], uncertain_regions: [], uncertainty: { overall: 0, notes: [] },
    meta: { generator: 'unit', tokens_version: 'map-1', detector_version: null },
  } as unknown as GeometryDoc;
  const zones = [
    { id: ROOM, name: 'פינת 3D', level_id: 'L0', polygon: [{ x: 0.12, y: 0.46 }, { x: 0.22, y: 0.46 }, { x: 0.22, y: 0.58 }, { x: 0.12, y: 0.58 }] },
    // a closet right against the west wall's inner face (evidence-studio-room-occlude.spec.ts has the same two rooms)
    { id: CLOSET, name: 'ארון', level_id: 'L0', polygon: [{ x: 0.106, y: 0.28 }, { x: 0.16, y: 0.28 }, { x: 0.16, y: 0.4 }, { x: 0.106, y: 0.4 }] },
  ];
  return buildScene({ doc, width: 1600, height: 1200, anchors: [], entityStates: {}, circuitStates: {}, zones });
}
const plate = (d: SceneDescription, id = ROOM): ScenePart => d.parts.find((p) => p.id === `room:${id}`)!;
const westRuns = (d: SceneDescription) => d.parts.filter((p) => p.kind === 'wall' && p.userData.id === 'w').map((p) => p.id).sort();
/** Whether a part of the description lies between the eye and a point (the first millimetre left out). */
const blockers = (d: SceneDescription, from: Vec3, eye: Vec3) => d.parts.filter((p) => ['wall', 'lintel', 'sill', 'head', 'window', 'door'].includes(p.kind) && p.shape === 'box' && segmentHitsBox(p, from, eye)).map((p) => p.id).sort();
/** The description as SceneView draws it under a cut: each cut part keeps cutBox's box (a hidden part leaves). */
function underCut(d: SceneDescription, cut: Map<string, number>): SceneDescription {
  const elevation = new Map(d.levels.map((l) => [l.id, l.elevation_m]));
  const parts: ScenePart[] = [];
  for (const p of d.parts) {
    const h = cut.get(p.id);
    if (h === undefined) { parts.push(p); continue; }
    const box = cutBox(p, elevation.get(p.level_id ?? '') ?? 0, h);
    if (box) parts.push({ ...p, position: [p.position[0], box.y, p.position[2]], size: [p.size[0], box.h, p.size[2]] });
  }
  return { ...d, parts };
}
/** The sight points of a room that some part of the description hides from the eye. */
const hidden = (d: SceneDescription, room: ScenePart, eyeOf: (p: Vec3) => Vec3) => roomSightPoints(room).filter((p) => blockers(d, p, eyeOf(p)).length > 0);

/** The floor map's stage and the top preset's pose before the focus, as evidence-studio-room-occlude.spec.ts measured them at
 * 1024 x 768 (tablet) and 1440 x 900 (desktop), the room card's 384 px at the stage's left; the rooms whose line to the eye a wall
 * crosses there. */
const STAGES: Record<string, { stage: P; eye: Vec3; target: Vec3; blocked: string[]; focused: Record<string, Vec3> }> = {
  tablet: { stage: [878, 473], eye: [8, 19.059, 6.966], target: [8, 1.8, 6.965], blocked: [ROOM, CLOSET], focused: { [ROOM]: [1.672, 2.867, 6.24], [CLOSET]: [1.185, 2.59, 4.08] } },
  desktop: { stage: [1294, 647], eye: [8, 18.336, 5.942], target: [8, 1.8, 5.941], blocked: [CLOSET], focused: { [ROOM]: [1.954, 2.867, 6.24], [CLOSET]: [1.439, 2.59, 4.08] } },
};

test.describe('the sight cut of a focused room', () => {
  test('a segment meets a turned box only where it passes through it; its first millimetre never counts', () => {
    // a 4 x 3 x 0.2 m wall standing on the floor, turned 30 deg about y
    const box = { id: 'b', kind: 'wall', shape: 'box', position: [0, 1.5, 0], size: [4, 3, 0.2], rotation: [0, 30, 0], color: '', opacity: 1, group: null, level_id: 'L0', userData: { id: 'b', kind: 'wall' } } as ScenePart;
    // across the wall's thickness at its middle: through
    const n: Vec3 = [Math.sin(Math.PI / 6), 0, Math.cos(Math.PI / 6)]; // the wall's normal (a box along +x turned by yaw t has normal (sin t, cos t))
    expect(segmentHitsBox(box, [-n[0] * 2, 1, -n[2] * 2], [n[0] * 2, 1, n[2] * 2])).toBe(true);
    // over its top: not
    expect(segmentHitsBox(box, [-n[0] * 2, 3.2, -n[2] * 2], [n[0] * 2, 3.2, n[2] * 2])).toBe(false);
    // stopping short of it: not
    expect(segmentHitsBox(box, [-n[0] * 2, 1, -n[2] * 2], [-n[0] * 0.2, 1, -n[2] * 0.2])).toBe(false);
    // beside its end (along the wall, past 2 m): not
    const along: Vec3 = [Math.cos(Math.PI / 6), 0, -Math.sin(Math.PI / 6)];
    expect(segmentHitsBox(box, [along[0] * 2.3 - n[0] * 2, 1, along[2] * 2.3 - n[2] * 2], [along[0] * 2.3 + n[0] * 2, 1, along[2] * 2.3 + n[2] * 2])).toBe(false);
    // from a point on its face outwards (a floor point that touches the wall): the first millimetre is left out
    expect(segmentHitsBox(box, [n[0] * 0.1, 1, n[2] * 0.1], [n[0] * 3, 2, n[2] * 3])).toBe(false);
    // degenerate: no length
    expect(segmentHitsBox(box, [0, 1, 0], [0, 1, 0])).toBe(false);
  });

  test('the sight points are the room plate centre and halfway to each corner, on the plate top', () => {
    const d = studio4();
    const pts = roomSightPoints(plate(d));
    expect(pts).toHaveLength(5);
    expect(pts[0][0]).toBeCloseTo(2.72, 9); // (0.12 + 0.22) / 2 x 16 m
    expect(pts[0][2]).toBeCloseTo(6.24, 9); // (0.46 + 0.58) / 2 x 12 m
    for (const p of pts) expect(p[1]).toBeCloseTo(plate(d).position[1] + plate(d).size[1], 9);
    expect(pts[1][0]).toBeCloseTo((2.72 + 1.92) / 2, 9);
    expect(pts[1][2]).toBeCloseTo((6.24 + 5.52) / 2, 9);
    // a curved room's many corners are thinned to at most eight
    const round = { ...plate(d), polygon: Array.from({ length: 40 }, (_, i) => [Math.cos((i * Math.PI) / 20), Math.sin((i * Math.PI) / 20)] as [number, number]) };
    expect(roomSightPoints(round).length).toBeLessThanOrEqual(9);
  });

  test('an eye beyond the west wall and below the line over its top cuts the west wall; straight above the room nothing is cut', () => {
    const d = studio4();
    const room = plate(d);
    // the eye 1 m outside the west wall (x 1.6 m), 2 m up: every line to the room's floor passes through the 3 m wall
    const outside: Vec3 = [0.6, 2, 6.24];
    const cut = sightCutIds(d, room, () => outside);
    expect(cut).toEqual(expect.arrayContaining(westRuns(d)));
    expect(cut.every((id) => d.parts.find((p) => p.id === id)!.userData.id === 'w')).toBe(true); // only the west wall
    // straight above the room's centre, high: nothing stands in front of it
    expect(sightCutIds(d, room, () => [2.72, 12, 6.24])).toEqual([]);
    // deterministic: the same eye, the same list, whatever the part order
    expect(sightCutIds({ ...d, parts: [...d.parts].reverse() }, room, () => outside)).toEqual(cut);
  });

  test('a cut wall takes the parts of its openings along; an opening in the way cuts its wall', () => {
    // a window in the west wall right beside the room (plan y 0.52: t = (0.6 - 0.52) / 0.5 from the south end)
    const d = studio4([opening('ww', 'w', 'window', 1.2, 1.2, 0.9, (0.6 - 0.52) / 0.5)]);
    const room = plate(d);
    const cut = sightCutIds(d, room, () => [0.6, 2, 6.24]);
    const windowParts = d.parts.filter((p) => p.userData.id === 'ww' && p.shape === 'box').map((p) => p.id);
    expect(windowParts.length).toBeGreaterThan(0);
    expect(cut).toEqual(expect.arrayContaining(windowParts));
    // an eye looking through the window opening only (between the sill and the head) still has the window glass and the head in the
    // way: the wall around it is cut
    const through = sightCutIds(d, room, () => [0.2, 1.4, 6.24]);
    expect(through).toEqual(expect.arrayContaining(westRuns(d)));
  });

  test('the orthographic view: parallel lines along the view direction; the sight cut lowers the run in front of the room, as the overview cutaway now does', () => {
    const d = studio4();
    const room = plate(d);
    const far = 60;
    const eyeOf = (p: Vec3): Vec3 => [p[0] + ISO_DIR[0] * far, p[1] + ISO_DIR[1] * far, p[2] + ISO_DIR[2] * far];
    // from the +x +z corner the room (west, against the south wall) sits behind the south wall's run west of the passage
    const cut = sightCutIds(d, room, eyeOf);
    const southWest = d.parts.filter((p) => p.kind === 'wall' && p.userData.id === 's' && p.position[0] < 8).map((p) => p.id);
    expect(southWest).toHaveLength(1);
    expect(cut).toEqual(expect.arrayContaining(southWest));
    // the overview cutaway lowers it too (STUDIO-ISO-WALL-SEGMENT-2730): that run's centre lies on the far half of the 45 deg azimuth,
    // but the run is judged by its point nearest to the camera, which reaches over the centre line (it used to stand at full height
    // there, and the room behind it could not be clicked in the iso overview)
    expect(cutawayIds(d, quantiseAzimuth(45))).toEqual(expect.arrayContaining(southWest));
    // and the west wall is never in front of the room from that corner
    expect(cut.some((id) => westRuns(d).includes(id))).toBe(false);
  });

  // STUDIO-ISO-WALL-SEGMENT-2730 (AT-STUDIO-ISO-WALL-SEGMENT-2730-1): the overview cutaway (level 2) judges each wall run by its point
  // nearest to the camera, not by its own centre
  test('the overview cutaway judges each run by its point nearest to the camera: no full-height run stands between the iso or perspective overview and a room', () => {
    const d = studio4();
    const az = quantiseAzimuth(45); // the iso and the perspective presets look from the +x +z corner
    const cut = cutawayIds(d, az);
    const e = sceneExtent(d);
    const cx = (e.x0 + e.x1) / 2;
    const cz = (e.z0 + e.z1) / 2;
    const tx = Math.cos((az * Math.PI) / 180);
    const tz = Math.sin((az * Math.PI) / 180);
    const side = (p: ScenePart) => (p.position[0] - cx) * tx + (p.position[2] - cz) * tz;
    const walls = d.parts.filter((p) => p.kind === 'wall' && p.shape === 'box' && p.level_id === 'L0');
    // the south wall's run west of the passage: its centre lies on the far half, its east end (nearest to the camera) on the camera's side
    const southWest = walls.find((p) => p.userData.id === 's' && p.position[0] < 8)!;
    expect(side(southWest)).toBeLessThan(0);
    expect(side(southWest) + footprintReach(southWest, tx, tz)).toBeGreaterThan(0);
    expect(cut).toContain(southWest.id);
    // every run of the south and east walls is cut now; the north and west walls face away from the camera and stay, though a north run
    // also reaches over the centre line
    expect(walls.filter((p) => p.userData.id === 's' || p.userData.id === 'e').every((p) => cut.includes(p.id))).toBe(true);
    expect(walls.some((p) => (p.userData.id === 'n' || p.userData.id === 'w') && cut.includes(p.id))).toBe(false);
    // a run whose nearest point too lies on the far half is never cut (the far half keeps the building's shape)
    for (const p of walls) if (side(p) + footprintReach(p, tx, tz) <= 0) expect(cut).not.toContain(p.id);
    // as the view draws it (every cut part at the cutaway's height, the openings along): from the iso direction and from the
    // perspective preset's no sight point of either room has a full-height wall in front of it, and nothing at all stands in front of
    // a room's centre (the points halfway to the south corners may sit behind the cut run's 0.7 m stub)
    const drawn = underCut(d, new Map(cut.map((id): [string, number] => [id, CUTAWAY_HEIGHT_M])));
    for (const dir of [ISO_DIR, PERSP_DIR])
      for (const id of [ROOM, CLOSET]) {
        const eyeOf = (p: Vec3): Vec3 => [p[0] + dir[0] * 60, p[1] + dir[1] * 60, p[2] + dir[2] * 60];
        const pts = roomSightPoints(plate(d, id));
        for (const p of pts) expect(blockers(drawn, p, eyeOf(p)).filter((b) => b.startsWith('wall:') && !cut.includes(b)), `${id} from ${dir}`).toEqual([]);
        expect(blockers(drawn, pts[0], eyeOf(pts[0])), `${id}'s centre from ${dir}`).toEqual([]);
      }
    // deterministic, whatever the part order
    expect(cutawayIds({ ...d, parts: [...d.parts].reverse() }, az)).toEqual(cut);
  });

  // STUDIO-ISO-SMALL-SCREENS-2730: the perspective overview as the live view places it - scene-frame.perspFit over the drawn building
  // in the stage less its overlays (sw-plan-3d.syncFrameInsets: a 12 px margin, 52 px at the top of a stage 480 px high or more, the
  // bar's height plus 16 px at the bottom; the tablet's bar is 64 px). The fit keeps the building above the bar by sliding the eye down,
  // further when the bar takes more of the stage: on the tablet the line from the room's centre crosses the lowered run under its 0.7 m
  // top. Still no full-height run stands between the eye and either room, and a part of each room is in sight - what
  // evidence-studio-room-occlude.spec.ts checks from this preset (the room's centre it checks from the iso preset only).
  test('the perspective overview on the desktop and the tablet: the eye slides down with the bar; still no full-height run stands in front of a room', () => {
    const d = studio4();
    const cut = cutawayIds(d, quantiseAzimuth(45));
    const drawn = underCut(d, new Map(cut.map((id): [string, number] => [id, CUTAWAY_HEIGHT_M])));
    const live = contentExtent(d);
    const insets: Record<string, { top: number; right: number; bottom: number; left: number }> = {
      desktop: { top: 52, right: 12, bottom: 46, left: 12 },
      tablet: { top: 12, right: 12, bottom: 80, left: 12 },
    };
    const eyes: Record<string, Vec3> = {};
    const crossing: Record<string, number> = {};
    for (const size of ['desktop', 'tablet']) {
      const [w, h] = STAGES[size].stage;
      const ins = insetFractions(insets[size], w, h);
      // these insets give the top preset's pose the floor map measured on that stage (STAGES)
      const top = perspFit(live, [0, 1, 0], 50, w / h, ins);
      for (let i = 0; i < 3; i++) expect(top.position[i], `${size} top`).toBeCloseTo(STAGES[size].eye[i], 2);
      const eye = perspFit(live, PERSP_DIR, 50, w / h, ins).position;
      eyes[size] = eye;
      for (const id of [ROOM, CLOSET]) {
        const pts = roomSightPoints(plate(d, id));
        for (const p of pts) expect(blockers(drawn, p, eye).filter((b) => !cut.includes(b)), `${size} ${id}: full height in front`).toEqual([]);
        expect(pts.some((p) => blockers(drawn, p, eye).length === 0), `${size} ${id}: in sight`).toBe(true);
      }
      // where the line from the room's centre to the eye crosses the south wall's inner face (z 7.1)
      const c = roomSightPoints(plate(d))[0];
      crossing[size] = c[1] + ((eye[1] - c[1]) * (7.1 - c[2])) / (eye[2] - c[2]);
    }
    expect(eyes.tablet[1]).toBeLessThan(eyes.desktop[1] - 0.5);
    expect(crossing.desktop).toBeGreaterThan(CUTAWAY_HEIGHT_M);
    expect(crossing.tablet).toBeLessThan(CUTAWAY_HEIGHT_M);
  });

  test('a low eye close to a wall: the sight cut takes the wall lower than the cutaway, down to hiding it', () => {
    const d = studio4();
    const room = plate(d);
    // the perspective preset's focus on the tablet (evidence-studio-room-occlude.spec.ts, the old build): 1.5 m up, south of the
    // south wall; the line from the room's centre crosses the wall about 0.55 m up - the cutaway's 0.7 m stub would still hide it
    const eye: Vec3 = [3.656, 1.525, 8.658];
    const south = d.parts.filter((p) => p.kind === 'wall' && p.userData.id === 's' && p.position[0] < 8).map((p) => p.id);
    const atCutaway = new Map(south.map((id): [string, number] => [id, CUTAWAY_HEIGHT_M]));
    expect(hidden(underCut(d, atCutaway), room, () => eye).length).toBeGreaterThan(0);
    const cut = sightCut(d, room, () => eye);
    expect([...cut.keys()]).toEqual(expect.arrayContaining(south));
    for (const id of south) expect(cut.get(id)!).toBeLessThan(CUTAWAY_HEIGHT_M);
    expect(hidden(underCut(d, cut), room, () => eye)).toEqual([]);
    // the heights are whole 5 cm steps, deterministic
    for (const h of cut.values()) expect(Math.abs(h * 20 - Math.round(h * 20))).toBeLessThan(1e-6);
    expect(sightCut({ ...d, parts: [...d.parts].reverse() }, room, () => eye)).toEqual(cut);
    // an eye right above the room's floor beside the wall: the wall is hidden altogether (height 0)
    const low = sightCut(d, room, () => [2.72, 0.1, 8.2]);
    expect(south.some((id) => low.get(id) === 0)).toBe(true);
  });

  for (const [size, stage] of Object.entries(STAGES)) {
    for (const id of [ROOM, CLOSET]) {
      test(`the room focus on the ${size} (${id}): the eye stands among the walls; the sight cut clears the line to the room`, () => {
        const d = studio4();
        const room = plate(d, id);
        const pts = roomSightPoints(room);
        const eye = focusEye(room, stage);
        // the root cause, as measured on the floor map (top preset, the room card's 384 px at the left): the focus brings the eye below
        // the walls' 3 m top (2.87 m over the floor here: the label point 0.1 m up plus about 2.77 m) and pans it west of the room
        expect(eye[1]).toBeLessThan(3);
        expect(eye[0]).toBeLessThan(roomSightPoints(room)[0][0]);
        const before = pts.map((p) => blockers(d, p, eye).filter((b) => b.startsWith('wall:')));
        if (stage.blocked.includes(id)) expect(before.some((b) => b.some((w) => westRuns(d).includes(w)))).toBe(true);
        // the eye is the one the floor map's focus reached (evidence-studio-room-occlude.spec.ts, the old build)
        const seen = stage.focused[id];
        for (let i = 0; i < 3; i++) expect(eye[i]).toBeCloseTo(seen[i], 2);
        // the sight cut lowers what stands in front of the room: no part stays between any sight point and the eye
        const cut = sightCut(d, room, () => eye);
        if (stage.blocked.includes(id)) expect([...cut.keys()]).toEqual(expect.arrayContaining(before.flat()));
        expect(hidden(underCut(d, cut), room, () => eye)).toEqual([]);
        // and nothing else: only the walls a sight line meets, never higher than the cutaway's
        for (const w of [...cut.keys()].filter((c) => c.startsWith('wall:'))) expect(pts.some((p) => segmentHitsBox(d.parts.find((x) => x.id === w)!, p, eye))).toBe(true);
        for (const h of cut.values()) expect(h).toBeLessThanOrEqual(CUTAWAY_HEIGHT_M);
        // level 3 lowers its one section plane instead, to SIGHT_MARGIN_M under the lowest sight line through a wall when that is under
        // its 1.25 m setting (the eye inside the west wall: the lines meet it high up, the setting already clears them); every wall and
        // opening cut at that world height leaves the room in sight
        const plane = Math.min(1.25, sightClearY(d, room, () => eye) - SIGHT_MARGIN_M);
        if (id === CLOSET) expect(plane).toBeLessThan(1.25);
        const elevation = new Map(d.levels.map((l) => [l.id, l.elevation_m]));
        const section = new Map(d.parts.filter((p) => ['wall', 'lintel', 'sill', 'head', 'window', 'door'].includes(p.kind)).map((p): [string, number] => [p.id, plane - (elevation.get(p.level_id ?? '') ?? 0)]));
        expect(hidden(underCut(d, section), room, () => eye)).toEqual([]);
      });
    }
  }
});

/** The eye of the room focus (room-focus.focusPose, as sw-plan-3d calls it) for a room of the description from a measured pose. */
function focusEye(room: ScenePart, m: { stage: P; eye: Vec3; target: Vec3 }): Vec3 {
  const pts = room.polygon!;
  const xs = pts.map((q) => q[0]);
  const zs = pts.map((q) => q[1]);
  const extent = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));
  const c = roomSightPoints(room)[0];
  const point: Vec3 = [c[0], room.position[1] + 0.1, c[2]]; // the room's label point (scene-builder LABEL_HEIGHT_M), as room-pills.ts takes it
  const to = focusPose({ position: m.eye, target: m.target, zoom: 1 }, point, extent, { left: 384, right: 0, top: 0, bottom: 0 }, { right: [1, 0, 0], up: [0, 0, -1], orthoHalfH: null, fov: 50, stageW: m.stage[0], stageH: m.stage[1] });
  return to.position;
}
