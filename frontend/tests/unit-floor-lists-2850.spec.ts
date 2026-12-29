import { expect, test, type Locator, type Page } from '@playwright/test';
import { openForms } from './helpers/form-page';

// FLOOR-LISTS-2850: the lists of the plan editor's inspector show the item that is selected, as it is in the saved draft. One inspector serves every wall
// (opening, connector): choosing another one, an undo and a redo change its values and keep its lists.
// The product's own panel, edits and autosave; what holds them here is a stand-in for the editor around them (no backend).
//   npx playwright test -c playwright.unit.config.ts tests/unit-floor-lists-2850.spec.ts
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem', viewport: { width: 1440, height: 900 } });

type Item = 'wall' | 'opening' | 'connector';
interface Floor { select(kind: Item, id: string): void; undo(): void; redo(): void; saved(kind: Item, id: string, key: string): unknown }
type W = { floor: Floor };

/** The panel over the sample plan: walls wa exterior, wb interior; doors oa right, oc left; connectors c1 stairs, c2 ramp. */
async function openFloor(page: Page): Promise<void> {
  await openForms(page, [
    "import { render as draw } from 'lit';",
    "import { renderConnectorSelection, renderStudioPanel } from '../screens/plan-studio-panel';",
    "import { StudioController } from '../map/studio-controller';",
    "import { patchConnector, patchOpening, patchWall } from '../map/studio-ops';",
    "import sample from '../../../contracts/fixtures/plan_geometry/sample-v2.json';",
    `const c1 = sample.connectors.find((c) => c.id === 'c1');
     let doc = { ...sample, connectors: [...sample.connectors, { ...c1, id: 'c2', kind: 'ramp' }] };
     let revision = 0, sel = null;
     const answer = () => ({ geometry: { id: 'g1', plan_version_id: 'v1', floor_id: 'f1', status: 'draft', revision, doc_hash: 'h' + revision }, doc, issues: [], published_hash: null, copy_candidates: [] });
     const box = document.body.appendChild(document.createElement('div'));
     const studio = new StudioController({ addController() {}, removeController() {}, requestUpdate: () => show(), updateComplete: Promise.resolve(true) },
       { load: async () => answer(), save: async (_v, d) => { doc = d; revision += 1; return answer(); } }, 20);
     const edit = (next) => { studio.commit(next); show(); };
     function show() {
       const d = studio.doc;
       if (!d) return;
       const c = sel?.kind === 'connector' ? d.connectors.find((x) => x.id === sel.id) : null;
       draw(c
         ? renderConnectorSelection({ doc: d, mode: null, start: null, sel: c, saveState: studio.saveState, linkTargets: [], linkBusy: false, stairShape: 'straight', phone: false },
           { patch: (id, p) => edit(patchConnector(studio.doc, id, p)) })
         : renderStudioPanel({ doc: d, W: 1000, H: 800, mode: 'select', wallDefaults: { kind: 'interior', thickness_m: 0.1 }, sel, saveState: studio.saveState, saveError: '', conflict: false,
           issues: [], copyCandidates: [], exportSvg: '', exportPng: '', exportDxf: '', exportIfc: '', busy: false, showEstimates: true, levels: d.levels, compact: true },
           { patchWall: (id, p) => edit(patchWall(studio.doc, id, p)), patchOpening: (id, p) => edit(patchOpening(studio.doc, id, p)) }), box);
     }
     await studio.load('v1');
     Object.assign(window, { floor: { select(kind, id) { sel = { kind, id }; show(); }, undo() { studio.undo(); show(); }, redo() { studio.redo(); show(); },
       saved: (kind, id, key) => doc[kind + 's'].find((x) => x.id === id)[key] } });`,
  ], () => undefined);
  await page.waitForFunction(() => 'floor' in window);
}
const select = (page: Page, kind: Item, id: string) => page.evaluate(([k, i]) => (window as unknown as W).floor.select(k as Item, i), [kind, id] as const);
const step = (page: Page, way: 'undo' | 'redo') => page.evaluate((w) => (window as unknown as W).floor[w](), way);

/** What the list shows is what the draft holds, once the draft was saved. */
async function same(page: Page, list: Locator, [kind, id, key]: readonly [Item, string, string], value: string): Promise<void> {
  const saved = () => page.evaluate(([k, i, n]) => (window as unknown as W).floor.saved(k as Item, i, n), [kind, id, key] as const);
  await expect.poll(saved).toBe(value);
  expect({ shown: await list.inputValue(), saved: await saved() }).toEqual({ shown: value, saved: value });
}

test.describe('the kind of a wall', () => {
  const kind = (page: Page) => page.locator('[data-selected-wall-kind]');

  test('one wall changed, then another one is chosen', async ({ page }) => {
    await openFloor(page);
    await select(page, 'wall', 'wb');
    await kind(page).selectOption('partition');
    await same(page, kind(page), ['wall', 'wb', 'kind'], 'partition');
    await select(page, 'wall', 'wa');
    await same(page, kind(page), ['wall', 'wa', 'kind'], 'exterior');
  });

  test('two walls changed, then back to the first one', async ({ page }) => {
    await openFloor(page);
    await select(page, 'wall', 'wb');
    await kind(page).selectOption('partition');
    await select(page, 'wall', 'wa');
    await kind(page).selectOption('railing');
    await same(page, kind(page), ['wall', 'wa', 'kind'], 'railing');
    await select(page, 'wall', 'wb');
    await same(page, kind(page), ['wall', 'wb', 'kind'], 'partition');
  });

  test('changed twice, then an undo', async ({ page }) => {
    await openFloor(page);
    await select(page, 'wall', 'wa');
    await kind(page).selectOption('partition');
    await kind(page).selectOption('railing');
    await step(page, 'undo');
    await same(page, kind(page), ['wall', 'wa', 'kind'], 'partition');
  });

  test('changed once, then an undo and a redo', async ({ page }) => {
    await openFloor(page);
    await select(page, 'wall', 'wa');
    await kind(page).selectOption('partition');
    await step(page, 'undo');
    await same(page, kind(page), ['wall', 'wa', 'kind'], 'exterior');
    await step(page, 'redo');
    await same(page, kind(page), ['wall', 'wa', 'kind'], 'partition');
  });
});

test('the opening direction of a door: two doors changed, then back to the first one', async ({ page }) => {
  await openFloor(page);
  const swing = page.locator('[data-selected-opening] select[aria-label="כיוון פתיחה"]');
  await select(page, 'opening', 'oa');
  await swing.selectOption('double');
  await select(page, 'opening', 'oc');
  await swing.selectOption('sliding');
  await same(page, swing, ['opening', 'oc', 'swing'], 'sliding');
  await select(page, 'opening', 'oa');
  await same(page, swing, ['opening', 'oa', 'swing'], 'double');
});

test('the kind of a connector: two changed, then back to the first one', async ({ page }) => {
  await openFloor(page);
  const kind = page.locator('[data-conn-kind]');
  await select(page, 'connector', 'c1');
  await kind.selectOption('elevator');
  await select(page, 'connector', 'c2');
  await kind.selectOption('ladder');
  await same(page, kind, ['connector', 'c2', 'kind'], 'ladder');
  await select(page, 'connector', 'c1');
  await same(page, kind, ['connector', 'c1', 'kind'], 'elevator');
});
