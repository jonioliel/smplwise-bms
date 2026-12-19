import { test, expect, type Locator, type Page } from '@playwright/test';
import type { GeometryDoc } from '../src/map/geometry';
import { FLOOR, VERSION, anchorRow, haEntity, installPerfMock, type CustomFloor } from './perf-3d-mocks';

// STUDIO-ROOM-OCCLUDE (AT-STUDIO-ROOM-OCCLUDE-1): on the live floor map's 3D view a selected room stays in sight and clickable once the
// room card's focus has moved the camera to it - on the desktop, on the 1024 x 768 tablet and on the phone, at the three quality levels,
// from the three overview presets. DEVICES-LIVE-REDS-2670 (evidence-plan-studio-4, "live map 2") found the room behind its west wall on
// the tablet: the room card stands at the left of the stage, so the focus pans the camera west of the room, and brings it down to about
// 2.9 m over the floor - under the 3 m walls; the wall on the card's side then stood between the eye and the room. The floor is plan
// studio 4's (a 16 x 12 m plan, four 3 m walls, its small room near the west wall, a lower level, its anchors and circuit) plus a closet
// right against the west wall, served by the mocked backend of perf-3d-mocks.ts (demo mode: no backend, no Home Assistant).
// A room the overview itself hides behind a wall is picked from the host, as the 2D or a list would pick it; the focus must show it.
// STUDIO-ISO-WALL-SEGMENT-2730 (AT-STUDIO-ISO-WALL-SEGMENT-2730-1): at level 2 the overview cutaway judges each wall run by its point
// nearest to the camera, so from the iso and the perspective overview no full-height run stands in front of either room - before any
// focus, what each sample point's line meets first is the room, furniture or a part the cutaway lowered, and the room is in sight (the
// iso preset used to keep the south wall's run west of its passage at full height: its own centre lies on the far half). From the iso
// preset (parallel lines, 35 deg up) the room's centre is the room to the view's pick on every stage. STUDIO-ISO-SMALL-SCREENS-2730: not
// from the perspective preset - its fit slides the eye down on a stage whose bar takes more of its height (the tablet's 878 x 473, the
// phone), so the line from the room's centre passes under the lowered run's 0.7 m top and the closet's centre lies behind a chair.
//   npx playwright test tests/evidence-studio-room-occlude.spec.ts --workers=2

const HOST = 'explore-floor-map';
/** Live map 2's room (plan studio 4) and a closet right against the same west wall. */
const ROOM = 'z-occl';
const CLOSET = 'z-closet';
type P = [number, number];
const wall = (id: string, polyline: P[], level = 'L0', extra: Record<string, unknown> = {}) => ({ id, level_id: level, polyline, thickness_m: 0.2, height_m: null, base_z_m: 0, kind: 'interior', confidence: 1, source: 'manual', locked: false, external_ids: {}, ...extra });
const ref = (entity: string | null) => (entity ? { resource_type: 'ha_entity', resource_id: entity } : null);
const opening = (id: string, wall_id: string, kind: string, width_m: number, height_m: number, sill_m: number, entity: string | null = null) => ({ id, wall_id, t: 0.5, kind, width_m, height_m, sill_m, swing: kind === 'door' ? 'left' : 'none', hinge: 'start', anchor_ref: ref(entity), confidence: 1, source: 'manual', external_ids: {} });
const obj = (id: string, item_id: string, position: P, size: { w_m: number; d_m: number; h_m: number }, z_m = 0, entity: string | null = null) => ({ id, item_id, level_id: 'L0', position, rotation_deg: 0, size, z_m, params: {}, label: null, anchor_ref: ref(entity), group_id: null, confidence: 1, source: 'manual', locked: false, external_ids: {} });
const LAMP = 'light.p4_lamp';
const LOCK = 'lock.p4_door';
const SW = 'switch.p4_k';

/** Plan studio 4's floor (evidence-plan-studio-4.spec.ts beforeAll): 1 m = 100 px, the 1600 x 1200 px plan is 16 x 12 m. */
function studio4Floor(): CustomFloor {
  const chairs = Array.from({ length: 6 }, (_, k) => obj(`ch${k}`, 'chair.basic', [0.25 + 0.08 * (k % 3), 0.35 + 0.1 * Math.floor(k / 3)], { w_m: 0.45, d_m: 0.45, h_m: 0.85 }));
  const doc = {
    schema_version: '2.0', plan_version_id: VERSION, floor_id: FLOOR, source: { sha256: '', file_name: 'plan.png', mime: 'image/png', page: 1 },
    dimensions: { width_px: 1600, height_px: 1200, scale_m_per_px: 0.01, calibration: { status: 'measured', method: 'manual', pairs: [], residual_pct: null, reason: null } },
    transform: { rotation: 0, crop: null },
    levels: [
      { id: 'L0', name: 'ראשי', elevation_m: 0, ceiling_height_m: 3, is_default: true },
      { id: 'L1', name: 'תחתון', elevation_m: -1.2, ceiling_height_m: 6, is_default: false },
    ],
    walls: [wall('n', [[0.1, 0.1], [0.9, 0.1]]), wall('e', [[0.9, 0.1], [0.9, 0.6]]), wall('s', [[0.9, 0.6], [0.1, 0.6]]), wall('w', [[0.1, 0.6], [0.1, 0.1]]), wall('lw', [[0.2, 0.9], [0.8, 0.9]], 'L1', { kind: 'low', height_m: 1 })],
    openings: [opening('dr', 'n', 'door', 0.9, 2.1, 0, LOCK), opening('wn', 'e', 'window', 1.2, 1.2, 0.9), opening('ps', 's', 'passage', 1.0, 2.1, 0)],
    rooms: [],
    objects: [...chairs, obj('lb', 'light.ceiling', [0.2, 0.2], { w_m: 0.4, d_m: 0.4, h_m: 0.1 }, -0.3, LAMP), obj('lk', 'light.ceiling', [0.6, 0.3], { w_m: 0.4, d_m: 0.4, h_m: 0.1 }, -0.3)],
    circuits: [{ id: 'k', name: 'מעגל אולם', switch_entity_id: SW, member_ids: ['lk'], color_token: 'circuit-1', power_w: 0 }],
    connectors: [], labels: [], groups: [], uncertain_regions: [], uncertainty: { overall: 0, notes: [] },
    meta: { generator: 'studio-room-occlude-spec', tokens_version: 'map-1', detector_version: null },
  } as unknown as GeometryDoc;
  // plan studio 4's anchors (a camera at the plan centre looking north, the lock of the door, the lamp) and the switched circuit of the
  // second lamp: the same tools, strips and lists stand over the stage as in that run
  const anchors = [
    anchorRow('an-cam', null, 0.5, 0.5, { camera: { id: 'cam-p4', name: 'מצלמת 3D' }, fov: 90, radius: 0.5, mount_height_m: 3, tilt_deg: 15 }),
    anchorRow('an-lock', null, 0.5, 0.1, { entity: haEntity(LOCK, 'locked'), layer: 'doors' }),
    anchorRow('an-lamp', null, 0.2, 0.2, { entity: haEntity(LAMP, 'off') }),
  ];
  const circuitStates = { k: { entity_id: SW, name: 'מעגל אולם', color_token: 'circuit-1', member_ids: ['lk'], power_w: 0, state: 'on', known: true, fresh: true, available: true, can_control: false, actions: [] } };
  return {
    doc, widthPx: 1600, heightPx: 1200, anchors, circuitStates,
    rooms: [
      { id: ROOM, name: 'פינת 3D', level_id: 'L0', polygon: [[0.12, 0.46], [0.22, 0.46], [0.22, 0.58], [0.12, 0.58]] },
      // 0.86 x 1.44 m from the west wall's inner face (plan x 0.1 + half its 0.2 m)
      { id: CLOSET, name: 'ארון', level_id: 'L0', polygon: [[0.106, 0.28], [0.16, 0.28], [0.16, 0.4], [0.106, 0.4]] },
    ],
  };
}

interface View3d {
  description: { parts: { id: string; kind: string; position: [number, number, number]; polygon?: [number, number][]; userData: { id: string } }[] };
  toScreen: (p: [number, number, number]) => { x: number; y: number } | null;
  minFps: number;
  view: { pickAt: (x: number, y: number) => { id: string; kind: string; partId: string } | null; invalidate: () => void; cutawayNow: () => string[]; sectionPlaneY: () => number | null };
}

/** What the view cuts now: the parts lowered (levels 1-2: the overview cutaway and the sight cut) and the section plane (level 3). */
const cutOf = (el: Locator) =>
  el.evaluate((n) => {
    const v = (n as unknown as View3d).view;
    const y = v.sectionPlaneY();
    return { parts: v.cutawayNow().join(' '), plane: y === null ? '-' : String(Math.round(y * 100) / 100) };
  });

type Rung = 'full' | 'schematic' | 'lite';
const LEVEL: Record<Rung, string> = { schematic: '1', full: '2', lite: '3' };

async function open3d(page: Page, rung: Rung): Promise<Locator> {
  await page.addInitScript((r) => {
    try {
      localStorage.setItem('sw.plan3d.quality', r);
      localStorage.setItem('sw.plan3d.stack', 'closed'); // the levels as built (as plan studio 4 pins them)
      localStorage.removeItem('sw.plan3d.night');
    } catch {
      /* storage unavailable */
    }
  }, rung);
  await installPerfMock(page, { install: 'auto', floor: studio4Floor() });
  await page.goto(`/?design=a#/explore/floors/${FLOOR}`);
  const host = page.locator(HOST);
  const toggle = host.locator('[data-view-3d]');
  await expect(toggle).toBeAttached({ timeout: 120_000 });
  await expect(toggle).not.toHaveAttribute('disabled', '', { timeout: 120_000 });
  await toggle.click();
  const el = host.locator('sw-plan-3d[data-floor-3d]');
  await expect(el).toHaveAttribute('data-ready', '', { timeout: 120_000 });
  await expect(el).toHaveAttribute('data-frames', /\d+/, { timeout: 120_000 });
  await el.evaluate((n) => { (n as unknown as View3d).minFps = 0; });
  await expect(el).toHaveAttribute('data-quality', LEVEL[rung], { timeout: 30_000 });
  if (rung === 'lite') await expect.poll(() => el.evaluate((n) => (n as unknown as { view: { realPending: number } }).view.realPending), { timeout: 240_000 }).toBe(0);
  return el;
}

/** The camera has stopped (damping, the focus move): the drawn frame count holds still for a while. */
async function rest(page: Page, el: Locator): Promise<void> {
  await el.evaluate((n) => (n as unknown as View3d).view.invalidate());
  for (let i = 0; i < 30; i++) {
    const f = await el.getAttribute('data-frames');
    await page.waitForTimeout(250);
    if ((await el.getAttribute('data-frames')) === f) return;
  }
}

/** A sample point of a room on the stage: `what` is the view's pick there (an id) or what covers the canvas; `part` is the scene part
 * the pick met first ('' = nothing). */
interface RoomPoint {
  at: { x: number; y: number };
  what: string;
  part: string;
  ok: boolean;
  centre: boolean;
}

/** What stands at each sample point of the room - its centre, then halfway to each corner: `ok` where the topmost element is the
 * 3D canvas and the view's own pick (the one a click makes) meets the room; else what covers it. Host pixels. */
async function roomPoints(el: Locator, room: string): Promise<RoomPoint[]> {
  const box = (await el.boundingBox())!;
  const pts = await el.evaluate((node, id) => {
    const e = node as unknown as View3d;
    const room = e.description.parts.find((p) => p.id === `room:${id}`)!;
    const poly = room.polygon!;
    const n = poly.length;
    const [cx, cz] = poly.reduce(([x, z], q) => [x + q[0] / n, z + q[1] / n], [0, 0]);
    const cands: [number, number][] = [[cx, cz], ...poly.map((q) => [cx + (q[0] - cx) / 2, cz + (q[1] - cz) / 2] as [number, number])];
    return cands.map(([x, z]) => e.toScreen([room.position[0] + x, room.position[1] + 0.01, room.position[2] + z]));
  }, room);
  const out: RoomPoint[] = [];
  for (const [i, s] of pts.entries()) {
    if (!s) continue;
    const at = { x: box.x + s.x, y: box.y + s.y };
    const { what, part } = await el.evaluate((node, c) => {
      const hit = (node as unknown as View3d).view.pickAt(c.x, c.y);
      const pick = hit?.id ?? 'nothing';
      let e: Element | null = document.elementFromPoint(c.x, c.y);
      while (e?.shadowRoot) {
        const inner = e.shadowRoot.elementFromPoint(c.x, c.y);
        if (!inner || inner === e) break;
        e = inner;
      }
      const root = e?.getRootNode();
      const onCanvas = e?.localName === 'canvas' && root instanceof ShadowRoot && root.host === node;
      return { what: onCanvas ? pick : `under ${e?.closest('[class]')?.getAttribute('class') ?? e?.localName ?? 'nothing'} (pick ${pick})`, part: hit?.partId ?? '' };
    }, at);
    out.push({ at, what, part, ok: what === room, centre: i === 0 });
  }
  return out;
}

/** The view's pick at a sample point, whatever covers the canvas there (the phone's pills and bars stand over part of the stage). */
const pickOf = (p: RoomPoint): string => p.what.replace(/^under .*\(pick (.*)\)$/, '$1');
/** The scene parts of the structure (a wall run, or a part of an opening in it): ids `<kind>:<wall or opening>...`. */
const STRUCTURE = /^(wall|lintel|sill|head|window|door):/;

/** The stage size and the orbit pose (the evidence the unit spec's tablet pose comes from). */
const poseOf = (el: Locator) =>
  el.evaluate((n) => {
    const v = (n as unknown as { view: { active: { position: { x: number; y: number; z: number } }; controls: { target: { x: number; y: number; z: number } } } }).view;
    const r = (x: number) => Math.round(x * 1000) / 1000;
    return `stage ${n.clientWidth}x${n.clientHeight} eye ${r(v.active.position.x)},${r(v.active.position.y)},${r(v.active.position.z)} target ${r(v.controls.target.x)},${r(v.controls.target.y)},${r(v.controls.target.z)}`;
  });

for (const rung of ['full', 'schematic', 'lite'] as const) {
  test(`a focused room stays in sight and clickable from every overview preset (${rung})`, async ({ page }, info) => {
    test.skip(process.env.SW_LIVE === '1', 'demo-mode spec (a mocked backend)');
    test.setTimeout(300_000);
    const el = await open3d(page, rung);
    const host = page.locator(HOST);
    const report: string[] = [];
    const failures: string[] = [];
    for (const preset of ['top', 'iso', 'persp'] as const) {
      for (const room of [ROOM, CLOSET]) {
        await el.locator(`[data-preset-${preset}]`).click();
        await expect(el).toHaveAttribute('data-preset', preset);
        await rest(page, el);
        const posed = await poseOf(el);
        const overview = await cutOf(el);
        // the overview: the room is clicked where the canvas shows it (live map 2's first click); a room the overview hides behind a
        // wall is picked another way (the 2D, a list): the host's own room selection
        const seen = await roomPoints(el, room);
        const before = seen.find((p) => p.ok);
        // STUDIO-ISO-WALL-SEGMENT-2730: level 2's overview cutaway leaves no full-height run in front of the room from the iso and the
        // perspective presets, before any focus (levels 1 and 3 have no part-wise overview cutaway; the top preset cuts nothing): what
        // the line of each sample point meets first is the room, furniture or a part the cutaway lowered to its 0.7 m - never a run or
        // an opening part left at full height - and a point of the room is the room to the view's pick
        if (rung === 'full' && preset !== 'top') {
          const lowered = new Set(overview.parts.split(' '));
          const centre0 = seen.find((p) => p.centre);
          report.push(`${info.project.name} ${rung} ${preset} ${room} overview: ${seen.map((p) => `${pickOf(p)}/${p.part || '-'}`).join(', ')}; from ${posed}`);
          for (const p of seen) if (STRUCTURE.test(p.part) && !lowered.has(p.part)) failures.push(`overview ${preset} ${room}: ${p.part} stands at full height in front of the room (cut [${overview.parts}])`);
          if (!seen.some((p) => pickOf(p) === room)) failures.push(`overview ${preset} ${room}: no point of the room is the room to the pick (cut [${overview.parts}])`);
          // the iso preset's parallel lines rise 35 deg: from the room's centre (0.86 m inside the south wall) the line passes the
          // lowered run about 0.16 m over its top, on every stage. STUDIO-ISO-SMALL-SCREENS-2730: not the perspective preset's - its fit
          // keeps the building above the bar by sliding the eye down, further when the bar takes more of the stage: the centre's line
          // crosses the run's inner face about 0.73 m up on the desktop and 0.63 m up on the tablet, under the cut stub's 0.7 m (not a
          // full-height run), and the closet's centre lies behind a chair there
          if (preset === 'iso' && (!centre0 || pickOf(centre0) !== room)) failures.push(`overview ${preset} ${room}: the room's centre is ${centre0 ? pickOf(centre0) : 'off the stage'} to the pick (cut [${overview.parts}])`);
        }
        if (before) await page.mouse.click(before.at.x, before.at.y);
        else await host.evaluate((n, id) => (n as unknown as { onZoneSelect: (id: string) => void }).onZoneSelect(id), room);
        await expect(el).toHaveAttribute('data-selected', room);
        await expect(host.locator(`sw-room-card[data-zone-id="${room}"]`)).toBeAttached();
        await rest(page, el);
        // the focus moved the camera: the room's centre is the room to the view's pick (nothing of the structure stands in front of
        // it), and a point of the room is on the canvas for the second click, which clears the selection
        const after = await roomPoints(el, room);
        const centre = after.find((p) => p.centre)?.what.replace(/^under .*\(pick (.*)\)$/, '$1');
        const again = after.find((p) => p.ok);
        const cut = await cutOf(el);
        const line = `${info.project.name} ${rung} ${preset} ${room} (${before ? 'canvas' : 'host'}): ${after.map((p) => p.what).join(', ')}; cut [${cut.parts}] plane ${cut.plane} (overview [${overview.parts}] plane ${overview.plane}); from ${posed}; to ${await poseOf(el)}`;
        report.push(line);
        console.log(`[room-occlude] ${line}`);
        if (centre !== room) failures.push(`${preset} ${room}: the focused room's centre is ${centre} to the pick`);
        if (again) {
          await page.mouse.click(again.at.x, again.at.y);
          await expect(el).toHaveAttribute('data-selected', '');
        } else {
          // the phone: its pills, level bar and buttons stand over much of the small stage above the room sheet, so a sample point
          // of the focused room may lie under one of them (the structure no longer does: the centre check above); the step of the
          // second click is the desktop's and the tablet's (live map 2), the phone keeps its look
          if (info.project.name !== 'mobile') failures.push(`${preset} ${room}: no point of the focused room is on the canvas and the room to its pick`);
          await host.evaluate((n, id) => (n as unknown as { onZoneSelect: (id: string) => void }).onZoneSelect(id), room); // clear it for the next step
          await expect(el).toHaveAttribute('data-selected', '');
        }
        await rest(page, el);
        // the room card closed: the camera went back to the overview's pose (sw-plan-3d.syncFocus) and the sight cut left with the
        // card - the parts cut and level 3's section plane are the overview's again
        const back = await cutOf(el);
        if (back.plane !== overview.plane) failures.push(`${preset} ${room}: the section plane stayed at ${back.plane} after the card closed (overview ${overview.plane})`);
        if (back.parts !== overview.parts) failures.push(`${preset} ${room}: [${back.parts}] cut after the card closed (overview [${overview.parts}])`);
      }
    }
    info.annotations.push({ type: 'room-points', description: report.join(' | ') });
    expect(failures, report.join('\n')).toEqual([]);
  });
}
