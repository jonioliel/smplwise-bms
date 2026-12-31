import { expect, test, type Locator, type Page } from '@playwright/test';
import { build } from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { settle } from './helpers/settle';

// SCHEDULE-AREA-CLIMATE (docs/changes/SCHEDULE-AREA-CLIMATE.md): the air conditioners of a place are turned on with a mode, a temperature and a fan speed, on the real editor,
// table, list and details with the demo data: four units, of which not all have the same modes and speeds. Every name is invented.
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem', actionTimeout: 10_000 });
test.setTimeout(90_000);

const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src');
const ORIGIN = 'http://arx.test';
const SHOTS = process.env.SW_SHOTS || '';
const SIZES = [{ name: 'phone', width: 390, height: 844 }, { name: 'tablet', width: 820, height: 1180 }, { name: 'tablet-wide', width: 1024, height: 768 }, { name: 'desktop', width: 1440, height: 900 }];
type Size = (typeof SIZES)[number];

let code: Promise<string> | null = null;
const bundle = () => (code ??= build({
  stdin: { contents: "import './design/boot'; import { DEMO_ENTITIES, demoStore } from './api/schedules-mock'; import './screens/schedule-editor'; import './screens/devices-schedules'; import './screens/schedule-drawer'; Object.assign(window, { DEMO_ENTITIES, store: demoStore() });", resolveDir: SRC, loader: 'ts', sourcefile: 'app.ts' },
  bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022', tsconfig: path.join(SRC, '../tsconfig.json'), logLevel: 'error',
  loader: { '.glb': 'empty', '.png': 'empty', '.jpg': 'empty', '.svg': 'text', '.css': 'text', '.woff2': 'empty', '.hdr': 'empty', '.ktx2': 'empty', '.wasm': 'empty' },
  define: { 'import.meta.env.BASE_URL': '"/app/"', 'import.meta.env.DEV': 'false', __ARX_BUILD__: '"test"' },
}).then((r) => r.outputFiles[0].text));

/** The page with the demo store in `window.store`, and in `window.sent` every draft that was saved. */
async function boot(page: Page, size: Size) {
  const js = await bundle();
  await page.setViewportSize(size);
  await page.route(`${ORIGIN}/**`, async (r) => {
    const p = new URL(r.request().url()).pathname.replace(/^\/app\//, '');
    if (!p) return r.fulfill({ contentType: 'text/html; charset=utf-8', body: '<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><script type="module" src="app.js"></script></head><body></body></html>' });
    if (p === 'app.js') return r.fulfill({ contentType: 'text/javascript; charset=utf-8', body: js });
    return r.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
  });
  await page.goto(`${ORIGIN}/app/`);
  await page.waitForFunction(() => 'store' in window, undefined, { timeout: 45_000 });
  await page.evaluate(() => {
    const w = window as unknown as { store: Record<string, (...a: unknown[]) => unknown>; sent: unknown[]; DEMO_ENTITIES: unknown[] };
    const at = { area_id: 'hall', area_name: 'אולם', floor_id: 'f1', floor_name: 'קומה 1' };
    w.DEMO_ENTITIES.push(...[1, 2, 3, 4].map((i) => ({ entity_id: `light.hall_${i}`, name: `מנורה ${i}`, domain: 'light', class: 'light', ...at })), { entity_id: 'media_player.hall', name: 'טלוויזיה', domain: 'media_player', class: 'media', ...at });
    w.sent = [];
    for (const [name, i] of [['create', 0], ['update', 1]] as const) {
      const was = w.store[name].bind(w.store);
      w.store[name] = (...a: unknown[]) => { w.sent.push(JSON.parse(JSON.stringify(a[i]))); return was(...a); };
    }
  });
}

const draft = (target: object | null, slots: object[], name = 'כיבוי ערב') => ({ name, weekdays: ['daily'], start_date: null, end_date: null, repeat: 'repeat', tags: [], conditions: { items: [], type: null, track: false }, slots, ...(target ? { target } : {}) });
const time = (start: string, ...actions: object[]) => ({ start, stop: null, actions });

/** A saved schedule in the demo store; `patch` changes what the server answers about its place. */
async function save(page: Page, d: object, patch = ''): Promise<string> {
  return page.evaluate(async ({ d, patch }) => {
    type Draft = { target?: { places: object[] } };
    const { store, sent } = window as unknown as { store: { items: { id: string; target?: object }[]; create: (d: unknown, on: boolean, c: boolean) => Promise<{ schedule: { id: string } }>; targetNow: (id: string) => Promise<unknown> }; sent: unknown[] };
    // a place that is deleted later was there when the schedule was made
    const { target } = d as Draft;
    const { schedule } = await store.create(target ? { ...d, target: { ...target, places: [{ kind: 'floor', id: 'f1' }] } } : d, true, false);
    if (target) store.items.find((s) => s.id === schedule.id)!.target = structuredClone(target);
    sent.length = 0;
    if (patch) {
      const was = store.targetNow.bind(store);
      store.targetNow = async (id) => new Function('now', `${patch}; return now;`)(await was(id));
    }
    return schedule.id;
  }, { d, patch });
}
async function edit(page: Page, id = ''): Promise<Locator> {
  await page.evaluate((id) => document.body.append(Object.assign(document.createElement('schedule-editor'), id ? { scheduleId: id } : { template: 'blank' })), id);
  const ed = page.locator('schedule-editor');
  await expect(ed.locator('[data-devices]')).toBeAttached();
  return ed;
}
const tab = async (ed: Locator, size: Size, id: 'board' | 'settings') => { if (size.name === 'phone') await ed.locator(`[data-phone-tab="${id}"]`).click(); };
const fits = async (page: Page) => { await settle(page); return page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth); };
const shot = async (page: Page, name: string, size: Size) => { if (SHOTS) { await page.waitForTimeout(350); await page.screenshot({ path: path.join(SHOTS, `air-${name}-${size.name}.png`) }); } };
const box = (p: Locator, key: string) => p.locator(`[data-place="${key}"]`).getByRole('checkbox');
const sent = (page: Page) => page.evaluate(() => (window as unknown as { sent: { target?: unknown; slots: { actions: unknown[] }[]; name: string }[] }).sent);
async function area(ed: Locator): Promise<Locator> {
  await ed.locator('[data-open-picker]').click();
  const p = ed.locator('schedule-entity-picker');
  await p.locator('[data-mode="area"]').click();
  await expect(p.locator('[data-place="floor:f1"]')).toBeVisible();
  return p;
}

const AIR = { places: [{ kind: 'floor', id: 'f1' }], kinds: ['climate'], excluded: [], slots: ['on', 'off'], climate: [{ hvac_mode: 'cool', temperature: 24, fan_mode: null }, null] };
const DESKTOP = SIZES[3];
const field = (ed: Locator, id: string) => ed.locator(`schedule-air-fields [data-air="${id}"]`);

for (const size of SIZES) {
  test(`${size.name}: a floor is turned on to cool, with a temperature and a fan speed`, async ({ page }) => {
    await boot(page, size);
    const ed = await edit(page);
    await ed.locator('[data-add-slot]').click();
    await tab(ed, size, 'settings');
    await ed.locator('[data-editor-name]').fill('מיזוג בוקר');
    const p = await area(ed);
    await p.locator('[data-kind="lighting"]').click();
    await p.locator('[data-kind="climate"]').click();
    await expect(p.locator('[data-off-only]')).toHaveCount(0);
    await box(p, 'floor:f1').click();
    await expect(p.locator('[data-area-line]')).toContainText('3 התקנים נכללים עכשיו');
    await shot(page, 'kinds', size);
    await p.locator('[data-picker-ok]').click();
    await tab(ed, size, 'board');
    await expect(ed.locator('schedule-slot-panel [data-turn="on"]')).toBeEnabled();
    const mode = field(ed, 'mode');
    await expect(mode.locator('option')).toHaveText(['בוחרים מצב', 'קירור', 'חימום', 'אוטומטי (1 מתוך 3)']);
    await expect(field(ed, 'temperature')).toHaveCount(0);
    await ed.locator('[data-editor-save]').click();
    expect(await sent(page), 'nothing is saved without a mode').toHaveLength(0);
    await tab(ed, size, 'board');
    await mode.selectOption('cool');
    await field(ed, 'temperature').fill('99');
    await field(ed, 'temperature').press('Tab');
    await expect(field(ed, 'temperature'), 'the edge of what the units take').toHaveValue('30');
    await field(ed, 'temperature').fill('24');
    await field(ed, 'temperature').press('Tab');
    await field(ed, 'fan').selectOption('high');
    await expect(ed.locator('[data-air-note]')).toHaveText(['2 מזגנים יידלקו בלי לשנות את מהירות המאוורר, כי אין להם המהירות הזאת.']);
    await expect(ed.locator('schedule-slot-panel .sum')).toHaveText('הדלקה · קירור 24° · מאוורר גבוה · קומה 1');
    await ed.locator('schedule-air-fields').scrollIntoViewIfNeeded();
    expect(await fits(page)).toBe(true);
    await settle(page);
    for (const id of ['mode', 'temperature', 'fan']) expect((await field(ed, id).boundingBox())!.height, id).toBeGreaterThanOrEqual(size.name === 'desktop' ? 36 : 44);
    await shot(page, 'slot', size);
    await ed.locator('[data-editor-save]').click();
    await expect.poll(() => sent(page)).toHaveLength(1);
    expect((await sent(page))[0].target).toEqual({ places: [{ kind: 'floor', id: 'f1' }], kinds: ['climate'], excluded: [], slots: ['on'], climate: [{ hvac_mode: 'cool', temperature: 24, fan_mode: 'high' }] });
  });
}

test('a mode that some of the units do not have says how many will not turn on', async ({ page }) => {
  await boot(page, DESKTOP);
  const ed = await edit(page, await save(page, draft(AIR, [time('08:00:00'), time('20:00:00')])));
  await ed.locator('[data-view-btn="table"]').click();
  await ed.locator('schedule-table-view [data-row] .n').first().click();
  const mode = field(ed, 'mode');
  await mode.selectOption('auto');
  await expect(ed.locator('[data-air-note]')).toHaveText(['2 מזגנים לא תומכים במצב הזה, ולכן לא יידלקו.']);
  await shot(page, 'no-mode', DESKTOP);
});

test('the details say what is asked of the air conditioners, and after a run which of them did not get it', async ({ page }) => {
  await boot(page, DESKTOP);
  const id = await save(page, draft(AIR, [time('08:00:00'), time('20:00:00')], 'מיזוג יומי'),
    `now.saved_by = 'joni'; now.runs = [{ started_at: '2026-12-29T06:00:00Z', slot: 0, result: 'sent', detail: { members: 3, sent: 2, climate: [
      { entity_id: 'climate.a', name: 'מזגן משרדים', area_name: null, no_mode: true, other_temperature: null, no_temperature: false, no_fan: false },
      { entity_id: 'climate.b', name: 'מזגן חדר ישיבות', area_name: null, no_mode: false, other_temperature: 20, no_temperature: false, no_fan: true }] } }]`);
  await page.evaluate(async (id) => {
    const { store } = window as unknown as { store: { get: (id: string) => Promise<unknown>; status: () => Promise<unknown> } };
    document.body.append(Object.assign(document.createElement('schedule-drawer'), { schedule: await store.get(id), status: await store.status(), open: true }));
  }, id);
  const dr = page.locator('schedule-drawer');
  await expect(dr).toContainText('הדלקה · קירור 24°');
  await expect(dr).toContainText('נשלח ל־2 התקנים. לא נדלקו, כי אין להם את המצב שנבחר: מזגן משרדים. קיבלו את הטמפרטורה הקרובה ביותר: מזגן חדר ישיבות (20°). נדלקו בלי מהירות המאוורר: מזגן חדר ישיבות.');
  await shot(page, 'details', DESKTOP);
});

test('the table shows the mode and the temperature of an hour that turns on', async ({ page }) => {
  await boot(page, DESKTOP);
  const ed = await edit(page, await save(page, draft(AIR, [time('08:00:00'), time('20:00:00')])));
  await ed.locator('[data-view-btn="table"]').click();
  const mode = ed.locator('schedule-table-view [data-cell="air-mode"]');
  await expect(mode).toHaveCount(1);
  await expect(mode).toHaveValue('cool');
  await ed.locator('schedule-table-view [data-cell="air-temperature"]').fill('22');
  await ed.locator('schedule-table-view [data-cell="air-temperature"]').press('Tab');
  await shot(page, 'table', DESKTOP);
  await ed.locator('[data-editor-save]').click();
  await expect.poll(() => sent(page)).toHaveLength(1);
  expect((await sent(page))[0].target).toMatchObject({ slots: ['on', 'off'], climate: [{ hvac_mode: 'cool', temperature: 22, fan_mode: null }, null] });
});

test('a copy of an hour asks the same of the air conditioners, and the copy is saved with it', async ({ page }) => {
  await boot(page, DESKTOP);
  const wish = { hvac_mode: 'cool', temperature: 24, fan_mode: 'high' };
  const ed = await edit(page, await save(page, draft({ ...AIR, climate: [wish, null] }, [{ start: '08:00:00', stop: '10:00:00', actions: [] }, time('20:00:00')])));
  await ed.locator('[data-view-btn="table"]').click();
  await ed.locator('schedule-table-view [data-row] .n').first().click();
  await ed.locator('[data-slot-duplicate]').first().click();
  await expect(ed.locator('schedule-slot-panel .sum')).toHaveText('הדלקה · קירור 24° · מאוורר גבוה · קומה 1');
  await expect(field(ed, 'mode')).toHaveValue('cool');
  await ed.locator('[data-editor-save]').click();
  await expect.poll(() => sent(page)).toHaveLength(1);
  expect((await sent(page))[0].target).toMatchObject({ slots: ['on', 'on', 'off'], climate: [wish, wish, null] });
});
