import { contentExtent, perspFit, type FrameInsets } from '../src/map/scene-frame';
import { test, expect, type Locator, type Page } from '@playwright/test';
import { demoSceneInput } from '../src/fixtures/demo-3d';
import { buildScene, type SceneDescription } from '../src/map/scene-builder';
import { leavesNoGlobals } from './helpers/page-globals';

// Plan Studio phase 4 (T087 task 5 review R1): real assertions on the three realisation behind <sw-plan-3d>, read from
// the element's (private) SceneView at runtime in headless Chromium - the camera after each preset, a pick inside an
// instance group, draw calls against the scene graph, the export Blob, the context released on removal, on-demand
// frames against continuous mode, and a click through a translucent upper plate. The style guide hosts the element.

type V3 = { x: number; y: number; z: number };
interface ViewProbe {
  camera: { position: V3 };
  controls: { target: V3 };
  frames: number;
}
type Probe = { view: ViewProbe; description: SceneDescription };

async function openDemo(page: Page): Promise<Locator> {
  await page.goto('/#/styleguide');
  await page.locator('styleguide-screen [data-3d-demo-load]').click();
  const el = page.locator('styleguide-screen sw-plan-3d');
  await expect(el).toHaveAttribute('data-ready', '', { timeout: 30000 });
  return el;
}

/** Wait until the view has stopped rendering (on demand: no change, damping settled): no frame drawn over 10 animation frames.
 * QUARANTINE-295: counted in the page's own animation frames, not in wall-clock time. The view draws at most one frame per
 * animation frame and damping settles over a number of FRAMES; in SwiftShader on a loaded runner a frame can take 250 ms, so
 * "no change across 400 ms, within 5 s" failed while damping was still (correctly) easing. */
async function settled(el: Locator): Promise<number> {
  return el.evaluate(async (n) => {
    const v = (n as unknown as Probe).view;
    let last = v.frames;
    for (let quiet = 0; quiet < 10;) {
      await new Promise((r) => requestAnimationFrame(r));
      if (v.frames === last) quiet++;
      else [quiet, last] = [0, v.frames];
    }
    return last;
  });
}

/** How many frames the view drew over the page's next `ticks` animation frames (continuous mode: one per animation frame). */
const framesOver = (el: Locator, ticks: number): Promise<number> =>
  el.evaluate(async (n, k) => {
    const v = (n as unknown as Probe).view;
    const f0 = v.frames;
    for (let i = 0; i < k; i++) await new Promise((r) => requestAnimationFrame(r));
    return v.frames - f0;
  }, ticks);

/** The demo without its entity pills (slice 1c: a pill is a DOM label standing over the point north of its entity; on
 * the small demo stage one may stand over the part a picking test clicks, and it would take the click - as the
 * floor map's entity layers switched off would leave the scene). The parts count changes with it. */
export const pillsOff = (el: Locator) => el.evaluate((n) => { const e = n as unknown as { description: SceneDescription }; e.description = { ...e.description, parts: e.description.parts.filter((p) => p.kind !== 'entity') }; });

async function clickPart(page: Page, el: Locator, partId: string): Promise<void> {
  const at = await el.evaluate((n, id) => {
    const e = n as unknown as { description: SceneDescription; toScreen: (p: [number, number, number]) => { x: number; y: number } | null };
    return e.toScreen(e.description.parts.find((p) => p.id === id)!.position);
  }, partId);
  expect(at, `${partId} projects into the view`).toBeTruthy();
  const box = (await el.boundingBox())!;
  await page.mouse.click(box.x + at!.x, box.y + at!.y);
}

test('the demo scene: counts by kind, instance groups and draw calls match the description', async ({ page }) => {
  test.setTimeout(90_000);
  const el = await openDemo(page);
  const expected = buildScene(demoSceneInput('f0')!);
  const counts = (d: SceneDescription): Record<string, number> => d.parts.reduce<Record<string, number>>((a, p) => ({ ...a, [p.kind]: (a[p.kind] ?? 0) + 1 }), {});
  // 8 rooms: 8 closed walls cut by 8 doors (4 straight boxes each, the cut side in two), 8 lintels, 8 leaves; 8 lamps + 6 chairs;
  // the demo cameras of f0 with their cones; the entities as DOM pills (slice 1c: no sprite in the scene), the lobby light on (a glow)
  expect(counts(expected)).toEqual({ floor: 1, wall: 40, lintel: 8, door: 8, object: 14, camera: 6, cone: 6, entity: 4, glow: 1 });
  const seen = await el.evaluate((n) => {
    const e = n as unknown as { description: SceneDescription; view: { scene: { traverse: (f: (o: Record<string, unknown>) => void) => void }; renderer: { info: { render: { calls: number } } } } };
    let instanced = 0;
    let instances = 0;
    let singles = 0;
    let sprites = 0;
    let lit = 0;
    e.view.scene.traverse((o) => {
      if (o.isInstancedMesh) {
        instanced++;
        instances += o.count as number;
      } else if (o.isMesh || o.isLine) singles++;
      if (o.isSprite) {
        singles++;
        sprites++;
      }
      if (o.isPointLight && (o.intensity as number) > 0) lit++;
    });
    return { parts: e.description.parts.length, instanced, instances, singles, sprites, lit, calls: e.view.renderer.info.render.calls };
  });
  expect(seen.parts).toBe(expected.parts.length);
  expect(seen.instanced).toBe(expected.stats.groups);
  expect(seen.instances).toBe(expected.stats.instanced);
  expect(seen.sprites).toBe(0); // the entity pills are DOM labels, laid out on the projected points
  await expect(el.locator('[data-3d-label]')).toHaveCount(counts(expected).entity);
  expect(seen.lit).toBe(1);
  expect(seen.calls).toBeGreaterThan(0);
  expect(seen.calls).toBeLessThanOrEqual(seen.instanced + seen.singles); // one call per instance group, never per part
});

test('the presets place the camera: top above the middle of the plan, a camera preset at the body looking down', async ({ page }) => {
  test.setTimeout(90_000);
  const el = await openDemo(page);
  await el.locator('[data-preset-top]').click();
  await expect(el).toHaveAttribute('data-preset', 'top');
  const top = await el.evaluate((n) => {
    const e = n as unknown as Probe;
    const v = e.view as unknown as { persp: { fov: number; aspect: number }; frameInsetFractions: () => FrameInsets };
    return { pos: { ...e.view.camera.position }, size: e.description.size, ceilings: e.description.levels.map((l) => l.elevation_m + l.ceiling_height_m), desc: e.description, fov: v.persp.fov, aspect: v.persp.aspect, insets: v.frameInsetFractions() };
  });
  // PLAN3D-POLISH-2430: straight above the middle of what the floor draws, slid into the free part of the stage (scene-frame.perspFit)
  const want = perspFit(contentExtent(top.desc), [0, 1, 0], top.fov, top.aspect, top.insets);
  expect(top.pos.x).toBeCloseTo(want.position[0], 2);
  expect(top.pos.z).toBeCloseTo(want.position[2] + 0.001, 2);
  expect(top.pos.y).toBeGreaterThan(Math.max(...top.ceilings));
  await el.locator('[data-preset-camera]').selectOption('cam-1');
  await expect(el).toHaveAttribute('data-preset', 'camera');
  const cam = await el.evaluate((n) => {
    const e = n as unknown as Probe;
    return { pos: { ...e.view.camera.position }, target: { ...e.view.controls.target }, body: e.description.parts.find((p) => p.id === 'cam:cam-1')!.position };
  });
  expect(cam.pos.x).toBeCloseTo(cam.body[0], 3);
  expect(cam.pos.y).toBeCloseTo(cam.body[1], 3);
  expect(cam.pos.z).toBeCloseTo(cam.body[2], 3);
  expect(cam.target.y).toBeLessThan(cam.pos.y); // the default tilt looks down (R-P4-T4-1)
  // an unknown camera leaves the view and the attribute as they were (M-1)
  await el.evaluate((n) => { (n as unknown as { preset: unknown }).preset = { camera: 'cam:nope' }; });
  await expect(el).toHaveAttribute('data-preset', 'camera');
  const after = await el.evaluate((n) => ({ ...(n as unknown as Probe).view.camera.position }));
  expect(after.x).toBeCloseTo(cam.pos.x, 6);
});

test('a chair inside a shared instance group is picked by its own id; the export leaves the outline out', async ({ page }) => {
  test.setTimeout(90_000);
  const el = await openDemo(page);
  await el.locator('[data-preset-top]').click();
  const group = await el.evaluate((n) => {
    const d = (n as unknown as Probe).description;
    const g = d.parts.find((p) => p.id === 'obj:dc4')!.group;
    return new Set(d.parts.filter((p) => p.group === g).map((p) => p.userData.id)).size;
  });
  expect(group).toBeGreaterThan(1); // dc4 shares its InstancedMesh with other ids
  await pillsOff(el);
  await clickPart(page, el, 'obj:dc4');
  await expect(el).toHaveAttribute('data-selected', 'dc4');
  await expect(page.locator('styleguide-screen [data-3d-demo-selected]')).toHaveText('dc4');
  // the download: stub the object URL and the anchor click, keep the Blob
  await page.evaluate(() => {
    const w = window as unknown as { __gltf: { blob: Blob | null; name: string } };
    w.__gltf = { blob: null, name: '' };
    URL.createObjectURL = (b: Blob | MediaSource) => { w.__gltf.blob = b as Blob; return 'blob:stub'; };
    URL.revokeObjectURL = () => undefined;
    HTMLAnchorElement.prototype.click = function click(this: HTMLAnchorElement) { w.__gltf.name = this.download; };
  });
  await el.locator('[data-export-gltf]').click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __gltf: { name: string } }).__gltf.name)).toBe('demo-floor.gltf');
  const out = await page.evaluate(async () => {
    const b = (window as unknown as { __gltf: { blob: Blob } }).__gltf.blob;
    const json = JSON.parse(await b.text()) as { asset: { generator: string }; nodes: { name?: string }[] };
    return { type: b.type, generator: json.asset.generator, nodes: json.nodes.length };
  });
  const drawn = await el.evaluate((n) => {
    const v = (n as unknown as { view: { root: { children: unknown[] }; outline: unknown } }).view;
    return { children: v.root.children.length, outline: v.outline !== null };
  });
  expect(out.type).toBe('model/gltf+json');
  expect(out.generator).toContain('GLTFExporter');
  expect(drawn.outline).toBe(true); // dc4 is still selected and outlined on screen
  expect(out.nodes).toBe(1 + drawn.children - 1); // the exported group and every child but the outline
});

// GATELANES-297 timing lane: counts frames over wall-clock windows on SwiftShader (FLAKY in 6 of the last 40 runs)
test('frames render on demand and stop when the scene is static; continuous mode keeps them going', { tag: '@timing-lane' }, async ({ page }) => {
  test.setTimeout(90_000);
  const el = await openDemo(page);
  const f1 = await settled(el);
  await page.waitForTimeout(1200);
  expect(await el.evaluate((n) => (n as unknown as Probe).view.frames)).toBe(f1);
  await expect(el).toHaveAttribute('data-frames', String(f1)); // the last count went out when the frames stopped
  await el.evaluate((n) => { (n as unknown as { continuous: boolean }).continuous = true; });
  await expect(el).toHaveAttribute('data-measure', '');
  // continuous: a frame on (nearly) every animation frame - more than 20 over 30, whatever the machine's frame rate (QUARANTINE-295:
  // "more than 20 frames within 5 s" asked for 4 fps, which SwiftShader on a loaded runner did not reach)
  expect(await framesOver(el, 30)).toBeGreaterThan(20);
  await expect.poll(async () => Number(await el.getAttribute('data-fps'))).toBeGreaterThan(0);
  await el.evaluate((n) => { (n as unknown as { continuous: boolean }).continuous = false; });
  const f2 = await settled(el);
  await page.waitForTimeout(800);
  expect(await el.evaluate((n) => (n as unknown as Probe).view.frames)).toBe(f2);
  // a preset change is one short burst, then quiet again
  await el.locator('[data-preset-top]').click();
  const f3 = await settled(el);
  expect(f3).toBeGreaterThan(f2);
});

test('a click goes through a translucent upper plate to the level below; the lower plate is an empty click', async ({ page }) => {
  test.setTimeout(90_000);
  const el = await openDemo(page);
  const input = demoSceneInput('f0')!;
  input.doc.levels.push({ id: 'L1', name: 'קומה 1', elevation_m: 3, ceiling_height_m: 3, is_default: false });
  input.doc.walls.push({ id: 'up', level_id: 'L1', polyline: [[0.02, 0.02], [0.98, 0.02], [0.98, 0.98], [0.02, 0.98], [0.02, 0.02]], thickness_m: 0.15, height_m: null, base_z_m: 0, kind: 'exterior', confidence: 1, source: 'manual', locked: false, external_ids: {} });
  const built = buildScene(input);
  const two = { ...built, parts: built.parts.filter((p) => p.kind !== 'entity') }; // no pills over the clicked points (see pillsOff)
  expect(two.levels.map((l) => l.id)).toEqual(['L0', 'L1']);
  await el.evaluate((n, d) => { (n as unknown as { description: unknown }).description = d; }, JSON.parse(JSON.stringify(two)));
  await expect(el).toHaveAttribute('data-parts', String(two.parts.length));
  await el.locator('[data-preset-top]').click();
  const plates = await el.evaluate((n) => {
    const v = (n as unknown as { view: { root: { children: { name: string; material?: { opacity: number } }[] } } }).view;
    return Object.fromEntries(v.root.children.filter((c) => c.name.startsWith('floor:')).map((c) => [c.name, c.material?.opacity ?? -1]));
  });
  expect(plates['floor:L0']).toBe(1);
  expect(plates['floor:L1']).toBeLessThan(1);
  const wall = two.parts.find((p) => p.kind === 'wall' && p.level_id === 'L0')!;
  await clickPart(page, el, wall.id);
  await expect(el).toHaveAttribute('data-selected', wall.userData.id);
  // the selection re-rendered the style guide, which hands the element its own demo description again (pills and all):
  // the two-level one once more before the floor click
  await el.evaluate((n, d) => { (n as unknown as { description: unknown }).description = d; }, JSON.parse(JSON.stringify(two)));
  await expect(el).toHaveAttribute('data-parts', String(two.parts.length));
  // an open bit of the lobby floor (room 0: x 0.67..5.67 m, z 0.67..5 m): between the chair columns and rows, 0.6 m off the
  // lamp, ~1.9 m from every wall. It was [1.2, 0, 4.4], 0.6 m from the lobby's south wall: since the live framing
  // (PLAN3D-POLISH-2430) the top camera stands over the free part of the stage rather than the plan's middle, and on the
  // narrow mobile stage that 3 m wall leans over the point - the click rightly hit the wall (dw0), not the floor.
  const floorAt = await el.evaluate((n) => (n as unknown as { toScreen: (p: [number, number, number]) => { x: number; y: number } | null }).toScreen([2.55, 0, 2.85]));
  expect(floorAt, 'the floor point projects into the view').toBeTruthy();
  const box = (await el.boundingBox())!;
  await page.mouse.click(box.x + floorAt!.x, box.y + floorAt!.y);
  await expect(el).toHaveAttribute('data-selected', '');
});

test('removing the element releases its WebGL context', async ({ page }) => {
  test.setTimeout(90_000);
  const el = await openDemo(page);
  const lost = await el.evaluate((n) => {
    const r = (n as unknown as { view: { renderer: { getContext: () => WebGLRenderingContext } } }).view.renderer;
    const before = r.getContext().isContextLost();
    n.remove();
    return { before, after: r.getContext().isContextLost() };
  });
  expect(lost).toEqual({ before: false, after: true });
});

test('element minors: a restored WebGL context redraws, a cancelled pointer never selects, the toast sits in the middle', async ({ page }) => {
  test.setTimeout(90_000);
  const el = await openDemo(page);
  await el.locator('[data-preset-top]').click();
  // a lost and restored context: the view draws again on its own
  const f0 = await settled(el);
  await el.evaluate(async (n) => {
    const gl = (n as unknown as { view: { renderer: { getContext: () => WebGLRenderingContext } } }).view.renderer.getContext();
    const ext = gl.getExtension('WEBGL_lose_context')!;
    ext.loseContext();
    await new Promise((r) => setTimeout(r, 300));
    ext.restoreContext();
  });
  await expect.poll(() => el.evaluate((n) => (n as unknown as Probe).view.frames), { timeout: 10000 }).toBeGreaterThan(f0);
  await settled(el);
  // pointerdown, pointercancel, pointerup on a chair: no part-select; the same without the cancel selects it (control)
  const at = await el.evaluate((n) => {
    const e = n as unknown as { description: SceneDescription; toScreen: (p: [number, number, number]) => { x: number; y: number } | null };
    return e.toScreen(e.description.parts.find((p) => p.id === 'obj:dc4')!.position)!;
  });
  const box = (await el.boundingBox())!;
  const selects = await el.evaluate((n, p) => {
    const canvas = (n as HTMLElement).shadowRoot!.querySelector('canvas')!;
    const out: unknown[] = [];
    n.addEventListener('part-select', (e) => out.push((e as CustomEvent).detail));
    const fire = (type: string) => canvas.dispatchEvent(new PointerEvent(type, { clientX: p.x, clientY: p.y, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, bubbles: true, composed: true }));
    fire('pointerdown');
    fire('pointercancel');
    fire('pointerup');
    const cancelled = out.length;
    fire('pointerdown');
    fire('pointerup');
    return { cancelled, control: out };
  }, { x: box.x + at.x, y: box.y + at.y });
  expect(selects.cancelled).toBe(0);
  expect(selects.control).toEqual([{ id: 'dc4', kind: 'object' }]);
  // the toast of a failed export: its centre is the stage's centre (the page is RTL)
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).direction)).toBe('rtl');
  const centres = await el.evaluate(async (n) => {
    const e = n as unknown as { showToast: (t: string) => void; updateComplete: Promise<boolean> };
    e.showToast('ייצוא glTF נכשל');
    await e.updateComplete;
    const t = (n as HTMLElement).shadowRoot!.querySelector('[data-3d-toast]')!.getBoundingClientRect();
    const h = (n as HTMLElement).getBoundingClientRect();
    return { toast: t.left + t.width / 2, host: h.left + h.width / 2 };
  });
  expect(Math.abs(centres.toast - centres.host)).toBeLessThan(2);
});

test('a new frameKey frames the new floor; a state push under the same key keeps the camera (T087 tuning, 0.1.89 list)', async ({ page }) => {
  test.setTimeout(90_000);
  const el = await openDemo(page);
  const f1 = buildScene(demoSceneInput('f-1')!);
  const f0 = buildScene(demoSceneInput('f0')!);
  type Framed = { pos: V3; target: V3 };
  const read = (): Promise<Framed> => el.evaluate((n) => { const e = n as unknown as Probe; return { pos: { ...e.view.camera.position }, target: { ...e.view.controls.target } }; });
  await el.evaluate((n, d) => { const e = n as unknown as { frameKey: string; description: SceneDescription }; e.frameKey = 'f0'; e.description = d; }, f0);
  await expect(el).toHaveAttribute('data-preset', 'iso');
  // the viewer orbits away from the preset
  await el.evaluate((n) => { const e = n as unknown as { view: { camera: { position: V3 & { set(x: number, y: number, z: number): void } }; controls: { update(): void } } }; const p = e.view.camera.position; p.set(p.x + 7, p.y + 3, p.z - 5); e.view.controls.update(); });
  const moved = await read();
  // a live state push: a new description object, the same key - the camera stays where the viewer put it
  await el.evaluate((n) => { const e = n as unknown as { description: SceneDescription }; e.description = { ...e.description, parts: [...e.description.parts] }; });
  await page.waitForTimeout(150);
  const pushed = await read();
  expect(pushed.pos.x).toBeCloseTo(moved.pos.x, 6);
  expect(pushed.pos.z).toBeCloseTo(moved.pos.z, 6);
  // another floor in the same element: framed on the new floor's extent, exactly as a fresh isometric preset frames it
  await el.evaluate((n, d) => { const e = n as unknown as { frameKey: string; description: SceneDescription }; e.frameKey = 'f-1'; e.description = d; }, f1);
  await page.waitForTimeout(150);
  const switched = await read();
  expect(Math.hypot(switched.pos.x - moved.pos.x, switched.pos.z - moved.pos.z)).toBeGreaterThan(1);
  await el.locator('[data-preset-iso]').click();
  const fresh = await read();
  for (const k of ['x', 'y', 'z'] as const) {
    expect(switched.pos[k]).toBeCloseTo(fresh.pos[k], 4);
    expect(switched.target[k]).toBeCloseTo(fresh.target[k], 4);
  }
  // a camera preset of the previous floor: the next floor opens on its isometric overview instead of the old view
  await el.evaluate((n, d) => { const e = n as unknown as { frameKey: string; description: SceneDescription; preset: unknown }; e.preset = { camera: 'cam:cam-1' }; e.description = d; e.frameKey = 'f0'; }, f0);
  await expect(el).toHaveAttribute('data-preset', 'camera');
  await el.evaluate((n, d) => { const e = n as unknown as { frameKey: string; description: SceneDescription }; e.frameKey = 'f-1'; e.description = d; }, f1);
  await expect(el).toHaveAttribute('data-preset', 'iso');
  const back = await read();
  expect(back.pos.x).toBeCloseTo(fresh.pos.x, 4);
  expect(back.pos.z).toBeCloseTo(fresh.pos.z, 4);
});

leavesNoGlobals();
