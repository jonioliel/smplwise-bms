import { test, expect, type APIRequestContext, type Locator, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { planPointInView } from './helpers/plan-point';

// Plan Studio phase 3 (T086) against the running developer backend: the detect tool on the synthetic apartment plan
// (the committed fixture of the backend baseline test), the door-width calibration hint, the refusals the editor handles
// (stubbed with page.route: nothing is really refused), the phone, and the DXF mapping screen on a committed synthetic
// drawing (tests/fixtures/plan-map.dxf, written by gen_plan_map_dxf.py). The spec builds its own site / building / floor
// and removes them at the end. Nothing here reaches Home Assistant. Runs only with SW_LIVE=1, in real Chrome with
// SW_CHROME=1.
const HERE = path.dirname(fileURLToPath(import.meta.url));
const APARTMENT = path.resolve(HERE, '..', '..', 'smplwise_vms', 'backend', 'tests', 'fixtures', 'plan_detect', 'apartment.png');
const NOISY = path.resolve(HERE, '..', '..', 'smplwise_vms', 'backend', 'tests', 'fixtures', 'plan_detect', 'noisy.png');
const DXF_M = path.resolve(HERE, 'fixtures', 'plan-map.dxf');
const DXF_MM = path.resolve(HERE, 'fixtures', 'plan-map-mm.dxf');
const ids = { site: '', building: '', floor: '', version: '', asset: '' };
let api: APIRequestContext;
let estimatesBefore: string | null | undefined;
const ED = 'explore-plan-editor';

type Wall = { id: string; source: string };
type Opening = { id: string; kind: string; width_m: number; wall_id: string };
type Obj = { id: string; item_id: string; external_ids: Record<string, string> };
type Draft = { geometry: { revision: number }; issues?: { severity: string }[]; doc: { walls: Wall[]; openings: Opening[]; objects: Obj[]; meta: { last_detection?: { accepted: Record<string, number> } }; dimensions: { calibration: { status: string } | null } } };
const draftOf = async (version = ids.version) => (await (await api.get(`api/v1/plan-versions/${version}/geometry?draft=true`)).json()) as Draft;

/** The error body every refused route answers with (smplwise/errors.py). */
const refusal = (status: number, code: string, details: Record<string, unknown> = {}, retryable = false) => (route: Route) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ code, user_message: `סירוב מדומה (${code})`, retryable, details }) });
const isDetect = (u: URL) => u.pathname.endsWith('/detect');
const isAccept = (u: URL) => u.pathname.endsWith('/detect/accept');
const isImport = (u: URL) => u.pathname.endsWith('/import-dxf-geometry');

/** The page coordinates of a normalized plan point on the canvas of `screen`. GATE-REDS-2660: brought into view first - pressing "זיהוי"
 * in the side column scrolled the editor's page and the plan's top wall with it, and the hover at the old coordinates landed above the
 * viewport (helpers/plan-point.ts). */
async function planPoint(page: Page, screen: string, x: number, y: number) {
  return planPointInView(page, page.locator(`${screen} sw-plan-canvas`), [x, y]);
}

/** Click a normalized plan point on the canvas of `screen`. */
async function clickPlan(page: Page, screen: string, x: number, y: number) {
  const p = await planPoint(page, screen, x, y);
  await page.mouse.click(p.x, p.y);
}

/** Candidates of one kind on the canvas, counted by id: a wall cut by its openings is drawn once per piece. */
const distinct = (loc: Locator) => loc.evaluateAll((els) => new Set(els.map((e) => e.getAttribute('data-candidate'))).size);
const cands = (kind: string) => `${ED} sw-plan-canvas [data-candidates] [data-candidate][data-kind="${kind}"]`;

async function openDetect(page: Page) {
  await page.goto(`/?design=a#/explore/floors/${ids.floor}/edit`);
  await expect(page.locator(`${ED} sw-plan-canvas`)).toBeAttached({ timeout: 20000 });
  await page.locator(`${ED} [data-tool="detect"]`).click();
  await expect(page.locator(`${ED} [data-detect-panel][data-detect-state="idle"]`)).toBeAttached();
}

async function runDetect(page: Page) {
  const detected = page.waitForResponse((r) => isDetect(new URL(r.url())) && r.request().method() === 'POST', { timeout: 65000 });
  await page.locator(`${ED} [data-detect-run]`).click();
  const r = await detected;
  expect(r.status()).toBe(200);
  await expect(page.locator(`${ED} [data-detect-panel][data-detect-state="candidates"]`)).toBeAttached();
  return (await r.json()) as { walls: Wall[]; openings: (Opening & { confidence: number })[]; elapsed_ms: number };
}

test.describe.serial('plan studio phase 3 (SW A)', () => {
  test.skip(process.env.SW_LIVE !== '1', 'set SW_LIVE=1 with the backend running');

  test.beforeAll(async ({ playwright }) => {
    api = await playwright.request.newContext({ baseURL: process.env.SW_BASE_URL || 'http://127.0.0.1:4173/' });
    estimatesBefore = (await (await api.get('api/v1/settings')).json()).settings['plan.estimates'];
    expect((await api.patch('api/v1/settings', { data: { 'plan.estimates': 'true' } })).status(), 'plan.estimates pinned').toBe(200);
    const stamp = new Date().toISOString().slice(0, 19);
    ids.site = (await (await api.post('api/v1/sites', { data: { name: `בדיקת זיהוי ${stamp}`, address: '' } })).json()).id;
    ids.building = (await (await api.post(`api/v1/sites/${ids.site}/buildings`, { data: { name: 'מבנה בדיקה' } })).json()).id;
    ids.floor = (await (await api.post(`api/v1/buildings/${ids.building}/floors`, { data: { name: 'קומת בדיקה', level: 0 } })).json()).id;
    const asset = await (await api.post(`api/v1/floors/${ids.floor}/plan-assets`, { multipart: { file: { name: 'apartment.png', mimeType: 'image/png', buffer: fs.readFileSync(APARTMENT) } } })).json();
    ids.asset = asset.id;
    const v = await (await api.post(`api/v1/floors/${ids.floor}/plan-versions`, { data: { asset_id: asset.id } })).json();
    ids.version = v.id;
    expect(v.width_px, 'the version keeps the fixture at 1600 px (max_render_px >= 1600)').toBe(1600);
    expect((await api.post(`api/v1/plan-versions/${ids.version}/publish`)).status()).toBe(200);
  });

  test.afterAll(async () => {
    if (!api) return;
    // every step is tried, even after one fails, so a single leftover does not keep the rest in the shared backend
    const failures: string[] = [];
    const step = async (what: string, run: () => Promise<number>, ok: number) => {
      try {
        const status = await run();
        if (status !== ok) failures.push(`${what}: ${status}`);
      } catch (err) {
        failures.push(`${what}: ${String(err)}`);
      }
    };
    try {
      if (estimatesBefore !== undefined && estimatesBefore !== null && estimatesBefore !== 'true')
        await step('plan.estimates restored', async () => (await api.patch('api/v1/settings', { data: { 'plan.estimates': estimatesBefore } })).status(), 200);
      if (ids.floor) await step('test floor removed', async () => (await api.delete(`api/v1/floors/${ids.floor}?force=true`)).status(), 204);
      if (ids.building) await step('test building removed', async () => (await api.delete(`api/v1/buildings/${ids.building}`)).status(), 204);
      if (ids.site) await step('test site removed', async () => (await api.delete(`api/v1/sites/${ids.site}`)).status(), 204);
    } finally {
      await api.dispose();
    }
    expect(failures, 'test data removed').toEqual([]);
  });

  test('detect candidates, accept by confidence, toggle, confirm, undo and redo: the draft gains automatic walls and viewers see nothing until a publish', async ({ page }) => {
    test.setTimeout(180_000);
    await openDetect(page);
    const result = await runDetect(page);
    await expect(page.locator(`${ED} [data-detect-summary]`)).toContainText('קירות');
    await expect(page.locator(`${ED} [data-detect-summary]`)).toContainText('זוהו ב־');
    await expect.poll(() => distinct(page.locator(cands('wall')))).toBe(7); // the apartment fixture: four outer walls and three partitions
    await expect(page.locator(cands('door'))).toHaveCount(4);
    await expect(page.locator(cands('window'))).toHaveCount(3);
    // the hit strokes are transparent (and a horizontal one has an empty box for Playwright): hover by coordinates
    const [a, b] = (result.walls[0] as Wall & { polyline: [number, number][] }).polyline;
    const mid = await planPoint(page, ED, a[0] + (b[0] - a[0]) * 0.4, a[1] + (b[1] - a[1]) * 0.4); // off the windows and the T at the middle
    await page.mouse.move(mid.x, mid.y);
    await expect(page.locator(`${ED} sw-plan-canvas [data-cand-score]`)).toHaveAttribute('data-cand-score-for', result.walls[0].id);
    await expect(page.locator(`${ED} sw-plan-canvas [data-cand-score] text`)).toContainText('ביטחון');
    const rows = page.locator(`${ED} [data-cand-row]`);
    const rejected = page.locator(`${ED} [data-cand-row][data-cand-state="rejected"]`);
    await expect(rows).toHaveCount(14);
    await page.locator(`${ED} [data-detect-accept-conf]`).click();
    const low = result.openings.filter((o) => o.confidence < 0.8).map((o) => o.id);
    expect(low.length, 'the two-line window scores 0.75').toBe(1);
    await expect(rejected).toHaveCount(1);
    await expect(page.locator(`${ED} [data-cand-row="${low[0]}"]`)).toHaveAttribute('data-cand-state', 'rejected');
    await expect(page.locator(`${ED} [data-detect-accepted]`)).toHaveText('13');
    await page.locator(`${ED} [data-detect-accept-all]`).click();
    await expect(rejected).toHaveCount(0);
    const first = rows.first(); // the first row is a wall: its openings go with it
    const onFirst = result.openings.filter((o) => o.wall_id === result.walls[0].id).length;
    await first.locator('input').click();
    await expect(first).toHaveAttribute('data-cand-state', 'rejected');
    await expect(rejected).toHaveCount(1 + onFirst);
    await first.locator('input').click(); // the wall comes back; its openings stay rejected until chosen
    await expect(first).toHaveAttribute('data-cand-state', 'accepted');
    await expect(rejected).toHaveCount(onFirst);
    await page.locator(`${ED} [data-detect-accept-all]`).click();
    // desktop: the selected candidate wall shows its two end handles (the phone test expects none)
    await first.locator('.linkbtn').click();
    await expect(page.locator(`${ED} [data-cand-selected]`)).toBeAttached();
    await expect(page.locator(`${ED} sw-plan-canvas [data-cand-vertex]`)).toHaveCount(2);
    const before = (await draftOf()).geometry.revision;
    const accepted = page.waitForResponse((r) => isAccept(new URL(r.url())));
    await page.locator(`${ED} [data-detect-confirm]`).click();
    expect((await accepted).status()).toBe(200);
    await expect(page.locator(`${ED} sw-plan-canvas [data-candidates]`)).toHaveCount(0);
    await expect(page.locator(`${ED} sw-plan-canvas [data-structure] [data-wall]`).first()).toBeAttached({ timeout: 10000 });
    expect(await page.locator(`${ED} sw-plan-canvas [data-structure] [data-wall]`).count()).toBeGreaterThanOrEqual(10); // seven walls cut by their openings
    const d = await draftOf();
    expect(d.geometry.revision, 'one accept, one revision').toBe(before + 1);
    expect(d.doc.walls.length).toBe(7);
    expect(d.doc.walls.every((w) => w.source === 'auto')).toBe(true);
    expect(d.doc.openings.length).toBe(7);
    expect(d.doc.meta.last_detection?.accepted).toEqual({ walls: 7, openings: 7, objects: 0 });
    expect((await api.get(`api/v1/plan-versions/${ids.version}/geometry`)).status(), 'nothing published').toBe(404);
    // the accept is one undo step, saved like any edit: Ctrl+Z undoes it, the rail button redoes it
    await page.keyboard.press('Control+z');
    await expect.poll(async () => (await draftOf()).doc.walls.length, { timeout: 15000 }).toBe(0);
    await page.locator(`${ED} button[aria-label="בצע שוב"]`).click();
    await expect.poll(async () => (await draftOf()).doc.walls.length, { timeout: 15000 }).toBe(7);
    await page.locator(`${ED} [data-tool="structure"]`).click();
    await expect(page.locator(`${ED} [data-studio-auto-count]`)).toContainText('14');
    await page.locator(`${ED} [data-studio-mode="select"]`).click();
    await clickPlan(page, ED, 0.4, 0.1); // the top wall of the apartment (y = 120 / 1200), between a window and the partition
    await expect(page.locator(`${ED} [data-selected-wall]`)).toBeAttached();
    await expect(page.locator(`${ED} [data-auto-badge="auto"]`)).toContainText('זוהה אוטומטית');
  });

  test('the door-width hint becomes an estimated calibration: metres show with the approximate sign', async ({ page }) => {
    test.setTimeout(180_000);
    await openDetect(page);
    await expect(page.locator(`${ED} [data-detect-replace]`), 'the draft holds automatic walls: replace is offered').toBeAttached();
    await runDetect(page);
    await expect(page.locator(`${ED} [data-calib-hint]`)).toContainText('משוער');
    const patched = page.waitForResponse((r) => r.url().includes('/calibration') && r.request().method() === 'PATCH');
    await page.locator(`${ED} [data-calib-hint-apply]`).click();
    expect((await patched).status()).toBe(200);
    await expect(page.locator(`${ED} [data-calib-hint-applied]`)).toContainText('≈');
    await expect(page.locator(`${ED} [data-calib-hint]`)).toHaveCount(0);
    const v = await (await api.get(`api/v1/plan-versions/${ids.version}`)).json();
    expect(v.calibration.status).toBe('estimated');
    expect(v.calibration.method).toBe('door_width');
    expect(Math.abs(v.scale_m_per_px / 0.01 - 1)).toBeLessThan(0.06); // the fixture draws 90 px doors: 0.9 m / 90 px
    expect((await draftOf()).doc.dimensions.calibration?.status).toBe('estimated');
    await page.locator(`${ED} [data-detect-discard]`).click();
    await expect(page.locator(`${ED} [data-detect-run]`)).toBeAttached();
    await page.locator(`${ED} [data-tool="structure"]`).click();
    await expect(page.locator(`${ED} [data-studio-scale]`)).toContainText('(הערכה, לא מדוד)');
    await page.locator(`${ED} [data-tool="measure"]`).click();
    // GATE-REDS-2660: from the top-left corner to the partition's foot on the top wall (x 120 -> 800 of the 1600 px plan). The plan's far
    // corner (0.925) lies under the floating tool rail on the 1024 px tablet, where the click lands on the rail, not on the plan
    await clickPlan(page, ED, 0.075, 0.1);
    await clickPlan(page, ED, 0.5, 0.1);
    const shown = page.locator(`${ED} [data-measure-distance]`);
    await expect(shown).toContainText('≈'); // estimated, not measured
    const metres = Number(/(\d+(?:\.\d+)?)/.exec((await shown.textContent()) ?? '')?.[1]);
    expect(Math.abs(metres - 680 * v.scale_m_per_px), `${metres} m shown for 680 px at the estimated ${v.scale_m_per_px} m/px`).toBeLessThan(0.15);
  });

  test('refusals: a timed-out run offers a lighter retry, the replace step names what goes, a stale or refused accept is explained', async ({ page }) => {
    test.setTimeout(180_000);
    await openDetect(page);
    // 504 detect_timeout (stubbed): the error and a retry at a lighter strength
    await page.route(isDetect, refusal(504, 'detect_timeout', { timeout_s: 60 }, true));
    await page.locator(`${ED} [data-detect-run]`).click();
    await expect(page.locator(`${ED} [data-detect-error="detect_timeout"]`)).toContainText('60 שניות');
    await expect(page.locator(`${ED} [data-detect-retry]`)).toContainText('0.40');
    await page.unroute(isDetect);
    const detected = page.waitForResponse((r) => isDetect(new URL(r.url())) && r.request().method() === 'POST', { timeout: 65000 });
    await page.locator(`${ED} [data-detect-retry]`).click();
    const run = await detected;
    expect(run.status()).toBe(200);
    expect(JSON.parse(run.request().postData() ?? '{}').strength).toBe(0.4);
    await expect(page.locator(`${ED} [data-detect-panel][data-detect-state="candidates"]`)).toBeAttached();
    const set = (await run.json()) as { walls: Wall[]; openings: Opening[] };
    expect(set.walls.length).toBeGreaterThan(0);
    // the draft holds 14 automatic items: "אשר" first names what the replace removes
    await page.locator(`${ED} [data-detect-confirm]`).click();
    await expect(page.locator(`${ED} [data-detect-replace-counts]`)).toContainText('7 קירות');
    await expect(page.locator(`${ED} [data-detect-replace-counts]`)).toContainText('7 פתחים');
    // 409 stale_revision (stubbed): explained, with a reload that keeps the candidates
    await page.route(isAccept, refusal(409, 'stale_revision', { current_revision: 99, sent_revision: 1 }));
    await page.locator(`${ED} [data-detect-replace-go]`).click();
    await expect(page.locator(`${ED} [data-detect-accept-error="stale_revision"]`)).toBeAttached();
    await expect(page.locator(`${ED} [data-detect-reload]`)).toBeAttached();
    await page.locator(`${ED} [data-detect-reload]`).click();
    await expect(page.locator(`${ED} [data-detect-accept-error]`)).toHaveCount(0);
    await expect(page.locator(`${ED} [data-detect-panel][data-detect-state="candidates"]`)).toBeAttached();
    await page.unroute(isAccept);
    // 422 candidate_shape naming one candidate (stubbed): its row is marked
    const marked = set.openings[0].id;
    await page.route(isAccept, refusal(422, 'candidate_shape', { ids: [marked] }));
    await page.locator(`${ED} [data-detect-confirm]`).click();
    await page.locator(`${ED} [data-detect-replace-go]`).click();
    await expect(page.locator(`${ED} [data-detect-accept-error="candidate_shape"]`)).toBeAttached();
    await expect(page.locator(`${ED} [data-cand-row="${marked}"][data-cand-bad]`)).toBeAttached();
    await page.unroute(isAccept);
    // 422 geometry_structure (stubbed): the issues list, one button per issue
    await page.route(isAccept, refusal(422, 'geometry_structure', { issues: [{ id: set.walls[0].id, message: 'קיר קצר מדי (מדומה)', severity: 'error' }] }));
    await page.locator(`${ED} [data-detect-confirm]`).click();
    await page.locator(`${ED} [data-detect-replace-go]`).click();
    await expect(page.locator(`${ED} [data-detect-issues]`)).toContainText('קיר קצר מדי (מדומה)');
    await page.unroute(isAccept);
    // the real replace: the 14 earlier automatic items go, the new ones come in, one revision
    const accepted = page.waitForResponse((r) => isAccept(new URL(r.url())));
    await page.locator(`${ED} [data-detect-confirm]`).click();
    await page.locator(`${ED} [data-detect-replace-go]`).click();
    const acc = await accepted;
    expect(acc.status()).toBe(200);
    const merge = (await acc.json()).merge as { removed_auto: number; accepted: { walls: number } };
    expect(merge.removed_auto).toBe(14);
    expect(merge.accepted.walls).toBe(set.walls.length);
    await expect(page.locator(`${ED} sw-plan-canvas [data-candidates]`)).toHaveCount(0);
    expect((await draftOf()).doc.walls.every((w) => w.source === 'auto')).toBe(true);
  });

  // Owner decision 2026-09-30: the plan editor is not offered on a phone (evidence-mobile-structure.spec.ts): skipped, not deleted.
  test.skip('phone: detection is available, candidate editing is not', async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await openDetect(page);
    await runDetect(page);
    await expect(page.locator(`${ED} [data-detect-phone-note]`)).toContainText('במסך רחב');
    const canvasBox = (await page.locator(`${ED} sw-plan-canvas`).boundingBox())!;
    const panelBox = (await page.locator(`${ED} [data-detect-panel]`).boundingBox())!;
    expect(panelBox.y, 'the panel sits below the plan').toBeGreaterThanOrEqual(canvasBox.y + canvasBox.height - 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), 'no sideways scroll').toBe(390);
    const firstWall = page.locator(`${ED} [data-cand-row]`).first();
    const id = await firstWall.getAttribute('data-cand-row');
    await firstWall.locator('.linkbtn').click(); // select the first candidate (a wall)
    await expect(page.locator(`${ED} [data-cand-selected="${id}"]`)).toContainText('≈');
    await expect(page.locator(`${ED} sw-plan-canvas [data-cand-vertex]`)).toHaveCount(0); // no end handles on a phone
    await page.locator(`${ED} [data-detect-discard]`).click();
    await expect(page.locator(`${ED} [data-detect-panel][data-detect-state="idle"]`)).toBeAttached();
  });

  test('DXF: the import screen maps the layers and blocks, a refused import can be retried, and the candidates reach the editor', async ({ page }) => {
    test.setTimeout(240_000);
    const im = 'explore-plan-import';
    const dxf = await (await api.post(`api/v1/floors/${ids.floor}/plan-assets`, { multipart: { file: { name: 'plan-map.dxf', mimeType: 'application/octet-stream', buffer: fs.readFileSync(DXF_M) } } })).json();
    expect(dxf.kind).toBe('dxf');
    await page.goto(`/?design=a#/explore/floors/${ids.floor}/import`);
    await page.locator(`${im} .assets button`, { hasText: 'plan-map.dxf' }).click();
    await expect(page.locator(`${im} [data-dxf]`)).toBeAttached({ timeout: 20000 });
    await expect(page.locator(`${im} [data-dxf-units]`)).toHaveText('m');
    await page.locator(`${im} sw-button`, { hasText: 'הבא' }).click();
    await page.locator(`${im} sw-button`, { hasText: 'הבא' }).click();
    const saved = page.waitForResponse((r) => r.url().endsWith('/plan-versions') && r.request().method() === 'POST');
    await page.locator(`${im} sw-button`, { hasText: 'שמור כטיוטה' }).click();
    const savedR = await saved;
    expect(savedR.status()).toBe(201);
    const dxfVersion = (await savedR.json()).id as string;
    const card = page.locator(`${im} [data-dxf-map][aria-busy="false"]`);
    await expect(card.locator('[data-dxf-map-row="A-WALL"]')).toBeAttached({ timeout: 20000 });
    for (const [layer, target] of [['A-WALL', 'walls'], ['A-DOOR', 'openings'], ['A-GLAZ', 'windows'], ['A-FURN', 'objects'], ['A-AREA', 'rooms'], ['TEXT', 'ignore']])
      await expect(card.locator(`[data-dxf-map-row="${layer}"] select[data-dxf-map-target]`), layer).toHaveValue(target);
    await expect(card.locator('[data-dxf-block-row="CHAIR"] select[data-dxf-block-target]')).toHaveValue('chair.basic');
    await expect(card.locator('[data-dxf-block-row="WIDGET"] select[data-dxf-block-target]')).toHaveValue('object.generic');
    await expect(card.locator('[data-dxf-block-row="DOOR90"] select[data-dxf-block-target]'), 'a door block is no object').toHaveValue('');
    await expect(card.locator('[data-dxf-block-row="DOOR90"] [data-dxf-block-none]')).toBeAttached();
    await expect(card.locator('[data-dxf-block-size-unit="m"]')).toBeAttached();
    await card.locator('[data-dxf-block-row="WIDGET"] select[data-dxf-block-target]').selectOption('chair.basic'); // an override
    await expect(card.locator('[data-dxf-map-count]')).toContainText('5 שכבות ממופות');
    // refusals of the body (stubbed, the real error shape): each is named on the card and the choices stay
    for (const [status, code, details] of [[422, 'unknown_item', { items: ['no.such.item'] }], [422, 'unknown_layer', { unknown: ['NO-SUCH-LAYER'] }], [409, 'not_dxf', {}]] as const) {
      await page.route(isImport, refusal(status, code, details));
      await card.locator('[data-dxf-import]').click();
      await expect(page.locator(`${im} [data-dxf-map-error="${code}"]`), code).toBeAttached();
      await page.unroute(isImport);
      await expect(card.locator('[data-dxf-block-row="WIDGET"] select[data-dxf-block-target]'), `${code}: the override stays`).toHaveValue('chair.basic');
      await expect(card.locator('[data-dxf-map-row="A-GLAZ"] select[data-dxf-map-target]'), `${code}: the layer choice stays`).toHaveValue('windows');
    }
    // 504 dxf_timeout (stubbed): the refusal and a retry
    await page.route(isImport, refusal(504, 'dxf_timeout', { timeout_s: 60 }, true));
    await card.locator('[data-dxf-import]').click();
    await expect(page.locator(`${im} [data-dxf-map-error="dxf_timeout"]`)).toBeAttached();
    await page.unroute(isImport);
    const imported = page.waitForResponse((r) => r.url().endsWith('/import-dxf-geometry'), { timeout: 65000 });
    await page.locator(`${im} [data-dxf-retry]`).click();
    const imp = await imported;
    expect(imp.status()).toBe(200);
    const sent = JSON.parse(imp.request().postData() ?? '{}') as { layer_map: Record<string, string>; block_map: Record<string, string | null> };
    expect(sent.block_map, 'only the override is sent; the door block stays out').toEqual({ WIDGET: 'chair.basic' });
    await expect(page.locator(`${im} [data-dxf-imported]`)).toContainText('קירות 7');
    await expect(page.locator(`${im} [data-dxf-imported]`)).toContainText('פתחים 3');
    await expect(page.locator(`${im} [data-dxf-imported]`)).toContainText('עצמים 5');
    await expect(page.locator(`${im} [data-dxf-imported-rooms]`)).toContainText('חדרים: 1');
    await page.locator(`${im} [data-dxf-open-editor]`).click();
    await expect(page).toHaveURL(/candidates=dxf/);
    await expect(page.locator(`${ED} [data-detect-summary]`)).toContainText('DXF', { timeout: 20000 });
    await expect(page.locator(`${ED} [data-detect-summary]`)).toContainText('5 עצמים');
    await expect.poll(() => distinct(page.locator(cands('wall')))).toBe(7); // six paired walls and the single-line partition
    await expect(page.locator(cands('door'))).toHaveCount(2); // the loose arc and the DOOR90 block on the door layer
    await expect(page.locator(cands('window'))).toHaveCount(1);
    await expect(page.locator(`${ED} [data-detect-objects]`)).toHaveAttribute('checked', '');
    await expect(page.locator(`${ED} [data-detect-rooms]`)).toContainText('חדר אחד');
    // owner form item 54 (round 9): the button imports the room as a zone of the floor
    const zonesNow = async () => ((await (await api.get(`api/v1/floors/${ids.floor}/zones`)).json()).zones as unknown[]).length;
    const zones0 = await zonesNow();
    await page.locator(`${ED} [data-detect-rooms]`).click();
    await expect.poll(zonesNow, { timeout: 10000 }).toBe(zones0 + 1);
    const accepted = page.waitForResponse((r) => isAccept(new URL(r.url())));
    await page.locator(`${ED} [data-detect-confirm]`).click();
    const accRes = await accepted;
    expect(accRes.status()).toBe(200);
    expect(((await accRes.json()).issues as { severity: string }[]).filter((i) => i.severity === 'error'), 'the accepted draft has no error issues').toEqual([]);
    await expect(page.locator(`${ED} [data-detect-accept-error]`)).toHaveCount(0);
    await expect(page.locator(`${ED} sw-plan-canvas [data-candidates]`)).toHaveCount(0);
    const g = await draftOf(dxfVersion);
    expect((g.issues ?? []).filter((i) => i.severity === 'error'), 'the stored draft has no error issues').toEqual([]);
    expect(g.doc.walls.length).toBe(7);
    expect(g.doc.walls.every((w) => w.source === 'imported')).toBe(true);
    const doors = g.doc.openings.filter((o) => o.kind === 'door');
    expect(doors.length).toBe(2);
    for (const o of doors) expect(Math.abs(o.width_m - 0.9)).toBeLessThan(0.02);
    expect(g.doc.openings.filter((o) => o.kind === 'window').length).toBe(1);
    const objs = g.doc.objects.map((o) => `${o.external_ids.dxf_block}:${o.item_id}`).sort();
    expect(objs, 'the override reached the draft; the door block on the furniture layer is no object').toEqual(['CHAIR:chair.basic', 'DESK:table.desk', 'DESK:table.desk', 'DESK:table.desk', 'WIDGET:chair.basic']);
    expect(g.doc.dimensions.calibration?.status).toBe('measured'); // the DXF units gave the version its scale
    // the millimetre copy of the drawing maps the same (API only)
    const mm = await (await api.post(`api/v1/floors/${ids.floor}/plan-assets`, { multipart: { file: { name: 'plan-map-mm.dxf', mimeType: 'application/octet-stream', buffer: fs.readFileSync(DXF_MM) } } })).json();
    const mmV = (await (await api.post(`api/v1/floors/${ids.floor}/plan-versions`, { data: { asset_id: mm.id } })).json()).id as string;
    const mmR = await api.post(`api/v1/plan-versions/${mmV}/import-dxf-geometry`, { data: { layer_map: sent.layer_map, block_map: {} } });
    expect(mmR.status()).toBe(200);
    const mmSet = (await mmR.json()) as { walls: Wall[]; openings: Opening[]; objects: Obj[] };
    expect([mmSet.walls.length, mmSet.openings.length, mmSet.objects.length]).toEqual([7, 3, 5]);
    for (const o of mmSet.openings.filter((x) => x.kind === 'door')) expect(Math.abs(o.width_m - 0.9)).toBeLessThan(0.02);
  });

  test('a bad scan (the tilted, noisy fixture): the run locks the button with a seconds counter, still proposes walls well under a minute, the kind buttons and "דחה הכול" drive the list, a click on the map rejects a wall, the rest is accepted (items 44, 45, 47, 48, 55)', async ({ page }) => {
    test.setTimeout(180_000);
    // owner form round 9: a new plan version of this floor on the noisy fixture (the editor opens the newest version)
    const noisy = await (await api.post(`api/v1/floors/${ids.floor}/plan-assets`, { multipart: { file: { name: 'noisy.png', mimeType: 'image/png', buffer: fs.readFileSync(NOISY) } } })).json();
    const nv = (await (await api.post(`api/v1/floors/${ids.floor}/plan-versions`, { data: { asset_id: noisy.id } })).json()) as { id: string; width_px: number };
    expect(nv.width_px).toBe(1600);
    await page.goto('about:blank');
    await openDetect(page);
    // item 44: the panel's controls
    await expect(page.locator(`${ED} [data-detect-walls]`)).toHaveAttribute('checked', '');
    await expect(page.locator(`${ED} [data-detect-openings]`)).toHaveAttribute('checked', '');
    await expect(page.locator(`${ED} [data-detect-strength]`)).toBeAttached();
    await expect(page.locator(`${ED} [data-detect-run]`)).toContainText('זהה אוטומטית');
    // item 45: the response is held back 2.5 s in the browser, so the running state can be seen: the button is locked
    // and counts seconds. The detection itself is the real one on the backend.
    await page.route(isDetect, async (route) => {
      const res = await route.fetch({ timeout: 65000 });
      await new Promise((r) => setTimeout(r, 2500));
      await route.fulfill({ response: res });
    });
    const started = Date.now();
    const detected = page.waitForResponse((r) => isDetect(new URL(r.url())) && r.request().method() === 'POST', { timeout: 70000 });
    await page.locator(`${ED} [data-detect-run]`).click();
    await expect(page.locator(`${ED} [data-detect-run]`)).toHaveAttribute('aria-busy', 'true');
    await expect(page.locator(`${ED} [data-detect-run]`)).toHaveAttribute('disabled', '');
    await expect(page.locator(`${ED} [data-detect-elapsed]`)).toHaveText(/^\d+$/);
    const res = await detected;
    const tookMs = Date.now() - started - 2500;
    await page.unroute(isDetect);
    expect(res.status()).toBe(200);
    const set = (await res.json()) as { walls: (Wall & { polyline: [number, number][] })[]; openings: Opening[]; elapsed_ms: number };
    await expect(page.locator(`${ED} [data-detect-panel][data-detect-state="candidates"]`)).toBeAttached();
    console.log(`NOISY ${set.walls.length} walls, ${set.openings.length} openings, server ${set.elapsed_ms} ms, round trip ${tookMs} ms`);
    // item 55: walls are still proposed, well under the minute the run is allowed
    expect(set.walls.length, 'walls proposed on the noisy scan').toBeGreaterThan(0);
    expect(set.elapsed_ms).toBeLessThan(30000);
    expect(tookMs).toBeLessThan(30000);
    await expect.poll(() => distinct(page.locator(cands('wall')))).toBe(set.walls.length);
    const rows = page.locator(`${ED} [data-cand-row]`);
    const accepted = page.locator(`${ED} [data-cand-row][data-cand-state="accepted"]`);
    const total = set.walls.length + set.openings.length;
    await expect(rows).toHaveCount(total);
    // item 47: "דחה הכול", "רק קירות", "קבל הכול" - the list and the confirm counter follow
    await page.locator(`${ED} [data-detect-reject-all]`).click();
    await expect(accepted).toHaveCount(0);
    await expect(page.locator(`${ED} [data-detect-accepted]`)).toHaveText('0');
    await page.locator(`${ED} [data-detect-accept-kind="wall"]`).click();
    await expect(accepted).toHaveCount(set.walls.length);
    await expect(page.locator(`${ED} [data-detect-accepted]`)).toHaveText(String(set.walls.length));
    await page.locator(`${ED} [data-detect-accept-all]`).click();
    await expect(accepted).toHaveCount(total);
    // item 55: what is wrong is rejected by a click on it in the map, on the first wall away from its openings
    const w0 = set.walls[0];
    const [a, b] = w0.polyline;
    const onIt = set.openings.filter((o) => o.wall_id === w0.id).map((o) => (o as unknown as { t: number }).t);
    const gap = (t: number) => Math.min(1, ...onIt.map((x) => Math.abs(x - t)));
    // a point of w0 whose topmost hit target is w0 itself (a T junction or a crossing wall may lie on top elsewhere). GATE-REDS-2660: the
    // point is brought into view first - "זיהוי" and the candidate rows scroll the editor's page, and elementFromPoint finds nothing outside
    // the viewport (helpers/plan-point.ts); a point under the floating tool rail is not w0's own hit and is passed over.
    const canvas = page.locator(`${ED} sw-plan-canvas`);
    const ownHit = async (t: number) => {
      const p = await planPointInView(page, canvas, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      return canvas.evaluate((el, q) => el.shadowRoot!.elementFromPoint(q[0], q[1])?.getAttribute('data-cand-hit') ?? null, [p.x, p.y] as [number, number]);
    };
    let tt = -1;
    const seen: string[] = [];
    for (const t of [0.3, 0.4, 0.6, 0.7, 0.2, 0.8, 0.35, 0.65]) {
      if (gap(t) <= 0.05) continue;
      const hit = await ownHit(t);
      seen.push(`${t}:${hit}`);
      if (hit === w0.id) {
        tt = t;
        break;
      }
    }
    expect(tt, `a free point on the first candidate wall ${w0.id} (hits: ${seen.join(' ')})`).toBeGreaterThan(0);
    await clickPlan(page, ED, a[0] + (b[0] - a[0]) * tt, a[1] + (b[1] - a[1]) * tt);
    await expect(page.locator(`${ED} [data-cand-row="${w0.id}"]`)).toHaveAttribute('data-cand-state', 'rejected');
    const onW0 = set.openings.filter((o) => o.wall_id === w0.id).length;
    await expect(accepted).toHaveCount(total - 1 - onW0);
    // item 48: on a wide screen the selected candidate wall's end is dragged before the accept, and the accepted wall keeps it
    expect(set.walls.length).toBeGreaterThanOrEqual(2);
    const w1 = set.walls[1];
    await page.locator(`${ED} [data-cand-row="${w1.id}"] .linkbtn`).click();
    await expect(page.locator(`${ED} sw-plan-canvas [data-cand-vertex]`)).toHaveCount(2);
    // an end of the wall brought into view (the tall plan runs below the viewport; GATE-REDS-2660: the reject click above may have scrolled
    // the page to w0), and its handle is the topmost thing there (not under the floating tool rail)
    const vh = page.viewportSize()!.height;
    const endOnScreen = async (i: 0 | 1) => {
      await planPointInView(page, canvas, w1.polyline[i]);
      const bx = await page.locator(`${ED} sw-plan-canvas [data-cand-vertex="${i}"]`).boundingBox();
      if (!bx || bx.y <= 10 || bx.y + bx.height >= vh - 40) return { bx: null, why: `${i}: box ${JSON.stringify(bx)}` };
      const top = await canvas.evaluate((el, q) => el.shadowRoot!.elementFromPoint(q[0], q[1])?.closest('[data-cand-vertex]')?.getAttribute('data-cand-vertex') ?? null, [bx.x + bx.width / 2, bx.y + bx.height / 2] as [number, number]);
      return top === String(i) ? { bx, why: '' } : { bx: null, why: `${i}: covered (${top})` };
    };
    let vi = -1;
    let end: { x: number; y: number; width: number; height: number } | null = null;
    const whyNot: string[] = [];
    for (const i of [0, 1] as const) {
      const r = await endOnScreen(i);
      if (r.bx) {
        vi = i;
        end = r.bx;
        break;
      }
      whyNot.push(r.why);
    }
    expect(vi, `an end of the wall on screen (viewport ${vh}; ${whyNot.join('; ')})`).toBeGreaterThanOrEqual(0);
    end = end!;
    const horizontal = Math.abs(w1.polyline[1][1] - w1.polyline[0][1]) < Math.abs(w1.polyline[1][0] - w1.polyline[0][0]);
    const [dx, dy] = horizontal ? [0, 25] : [25, 0]; // off the wall's own line
    await page.mouse.move(end.x + end.width / 2, end.y + end.height / 2);
    await page.mouse.down();
    await page.mouse.move(end.x + end.width / 2 + dx, end.y + end.height / 2 + dy, { steps: 6 });
    await page.mouse.up();
    const acc = page.waitForResponse((r) => isAccept(new URL(r.url())));
    await page.locator(`${ED} [data-detect-confirm]`).click();
    const accRes = await acc;
    expect(accRes.status()).toBe(200);
    const sentEdit = (JSON.parse(accRes.request().postData() ?? '{}') as { edits: Record<string, { polyline?: [number, number][] }> }).edits[w1.id];
    expect(sentEdit?.polyline, 'the dragged end travels as an edit of the candidate').toBeTruthy();
    const zoom = await page.locator(`${ED} sw-plan-canvas`).evaluate((el) => (el as unknown as { zoom: number }).zoom);
    const px = (p: [number, number], q: [number, number]) => Math.hypot((p[0] - q[0]) * 1600 * zoom, (p[1] - q[1]) * 1200 * zoom);
    const edited = sentEdit!.polyline!;
    expect(px(edited[1 - vi], w1.polyline[1 - vi]), 'the other end stays').toBeLessThan(1);
    expect(px(edited[vi], w1.polyline[vi]), 'the dragged end moved by the drag (screen px)').toBeGreaterThan(15);
    await expect(page.locator(`${ED} sw-plan-canvas [data-candidates]`)).toHaveCount(0);
    const d = await draftOf(nv.id);
    expect(d.doc.walls.length).toBe(set.walls.length - 1);
    expect(d.doc.walls.map((w) => w.id)).not.toContain(w0.id);
    expect(d.doc.walls.every((w) => w.source === 'auto')).toBe(true);
    const ends = (d.doc.walls as unknown as { polyline: [number, number][] }[]).map((w) => [w.polyline[0], w.polyline[w.polyline.length - 1]] as const);
    expect(ends.some(([s0, s1]) => (px(s0, edited[0]) < 3 && px(s1, edited[1]) < 3) || (px(s1, edited[0]) < 3 && px(s0, edited[1]) < 3)), 'the draft holds the wall as edited').toBe(true);
    expect(Date.now() - started, 'the whole run, from the click to the accepted draft').toBeLessThan(60000);
  });
});
