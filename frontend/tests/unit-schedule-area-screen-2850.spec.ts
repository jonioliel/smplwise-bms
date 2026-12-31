import { expect, test, type Locator, type Page } from '@playwright/test';
import { build } from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { settle } from './helpers/settle';

// SCHEDULE-AREA-SCREEN-2850 (docs/changes/SCHEDULE-AREA-SCREEN-2850.md): a schedule on a whole floor or room, on the real editor, picker, list and details drawer with the
// demo data. What the server alone can say (who joined, a place that was deleted, the runs) is put into the demo store by the test. Every name is invented.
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
const FLOOR = { places: [{ kind: 'floor', id: 'f1' }], kinds: ['lighting'], excluded: [], slots: ['off'] };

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
const shot = async (page: Page, name: string, size: Size) => { if (SHOTS) { await page.waitForTimeout(350); await page.screenshot({ path: path.join(SHOTS, `area-${name}-${size.name}.png`) }); } };
const box = (p: Locator, key: string) => p.locator(`[data-place="${key}"]`).getByRole('checkbox');
const heard = (p: Locator, key: string) => box(p, key).getAttribute('aria-checked');
const sent = (page: Page) => page.evaluate(() => (window as unknown as { sent: { target?: unknown; slots: { actions: unknown[] }[]; name: string }[] }).sent);
async function area(ed: Locator): Promise<Locator> {
  await ed.locator('[data-open-picker]').click();
  const p = ed.locator('schedule-entity-picker');
  await p.locator('[data-mode="area"]').click();
  await expect(p.locator('[data-place="floor:f1"]')).toBeVisible();
  return p;
}

for (const size of SIZES) {
  test.describe(size.name, () => {
    test('a whole floor: chosen, one device left out, and saved as a place and not as a list', async ({ page }) => {
      await boot(page, size);
      const ed = await edit(page);
      await ed.locator('[data-add-slot]').click();
      await tab(ed, size, 'settings');
      await ed.locator('[data-editor-name]').fill('ערב');
      const p = await area(ed);
      await expect(p.locator('[data-kind="lighting"]')).toHaveAttribute('aria-pressed', 'true');
      await expect(p.locator('[data-joins-note]')).toContainText('התקן חדש מהסוג הזה (תאורה) שיתווסף למקום שנבחר יצטרף לתזמון לבד.');
      await expect(p.locator('[data-area-line]')).toHaveText('עוד לא נבחר מקום');
      await expect(p.locator('[data-picker-ok]').getByRole('button')).toBeDisabled();
      await p.locator('[data-place="floor:f1"] .x').click();
      await box(p, 'area:hall').click();
      expect(await heard(p, 'floor:f1')).toBe('mixed');
      await expect(p.locator('[data-area-line]')).toContainText('4 התקנים נכללים עכשיו');
      await p.locator('[data-place="floor:f1"] .t').click();
      expect([await heard(p, 'floor:f1'), await heard(p, 'area:hall')]).toEqual(['true', 'true']);
      await expect(box(p, 'area:hall'), 'a room of a chosen floor cannot be taken out by itself').toBeDisabled();
      await expect(p.locator('[data-area-line]')).toContainText('5 התקנים נכללים עכשיו · 2 מהם דולקים');
      expect(await fits(page)).toBe(true);
      await shot(page, 'places', size);
      await p.locator('[data-area-members]').click();
      await expect(p.locator('[data-group="אולם"] [data-member]')).toHaveCount(4);
      await p.locator('[data-member="light.hall_2"] [data-leave-out]').click();
      await expect(p.locator('[data-member="light.hall_2"]')).toHaveClass(/out/);
      await expect(p.locator('[data-group="אולם"] .grp span'), 'the one that was left out is not counted').toHaveText('3');
      await expect(p.locator('[data-area-line]')).toContainText('4 התקנים נכללים עכשיו');
      await shot(page, 'members', size);
      await p.locator('[data-members-back]').click();
      await p.locator('[data-picker-ok]').click();
      const side = ed.locator('[data-target]');
      await expect(side.locator('[data-target-line]')).toHaveText(/קומה 1 · תאורה/);
      await expect(side.locator('[data-target-now]')).toContainText('4 התקנים נכללים עכשיו.');
      await expect(ed.locator('[data-target-effect]')).toContainText('חל על 4 התקנים. אילו פעל עכשיו:');
      expect(await fits(page)).toBe(true);
      await shot(page, 'editor', size);
      await tab(ed, size, 'board');
      await ed.locator('schedule-slot-panel [data-turn="off"]').click();
      await expect(ed.locator('schedule-slot-panel .sum')).toHaveText('כיבוי · קומה 1');
      await expect(ed.locator('schedule-slot-panel [data-add-entity]')).toHaveCount(0);
      await ed.locator('[data-view-btn="table"]').click();
      await expect(ed.locator('schedule-table-view .who')).toHaveText('קומה 1');
      await expect(ed.locator('schedule-table-view [data-cell="turn"]')).toHaveValue('off');
      await ed.locator('[data-editor-save]').click();
      await expect.poll(() => sent(page)).toHaveLength(1);
      const [d] = await sent(page);
      expect(d.target).toEqual({ places: [{ kind: 'floor', id: 'f1' }], kinds: ['lighting'], excluded: ['reg_light.hall_2'], slots: ['off'], climate: [null] });
      expect(d.slots.map((s) => s.actions)).toEqual([[]]);
    });

    test('a saved one: who joined, a place that was deleted, and a new name that leaves the place as it was', async ({ page }) => {
      await boot(page, size);
      const id = await save(page, draft({ ...FLOOR, places: [...FLOOR.places, { kind: 'area', id: 'west' }], excluded: ['reg_light.hall_3'] }, [time('22:00:00')]),
        "now.members[0].joined_at = '2026-12-28T10:00:00+02:00'; now.members[2].joined_at = '2026-12-28T11:00:00+02:00'; now.left_out = [{ entity_id: 'light.exit', name: 'שלט יציאה', area_name: 'אולם', reason: 'protected', reason_label: 'מוגן בידי מנהל' }]");
      const ed = await edit(page, id);
      await tab(ed, size, 'settings');
      const side = ed.locator('[data-target]');
      await expect(side.locator('[data-target-now]')).toContainText('אחד לא נכלל, כי מנהל סימן אותו כמוגן.');
      await expect(side.locator('[data-target-joined]')).toHaveText('2 התקנים הצטרפו מאז השמירה.');
      await expect(side.locator('[data-target-gone="west"]')).toBeVisible();
      await expect(side).toContainText('החדר נמחק, ולכן התזמון לא מפעיל בו דבר. שאר המקומות ממשיכים כרגיל.');
      await shot(page, 'saved', size);
      await expect(ed.locator('[data-editor-save]').getByRole('button'), 'nothing was changed yet').toBeDisabled();
      await ed.locator('[data-editor-name]').fill('שם אחר');
      await ed.locator('[data-editor-save]').click();
      await expect.poll(() => sent(page)).toHaveLength(1);
      expect((await sent(page))[0].target).toEqual({ places: [{ kind: 'floor', id: 'f1' }, { kind: 'area', id: 'west' }], kinds: ['lighting'], excluded: ['reg_light.hall_3'], slots: ['off'], climate: [null] });
      await expect(ed.locator('[data-editor-save]').getByRole('button'), 'the save has ended').toBeDisabled();
      await expect(ed.locator('[data-editor-save]')).toHaveText('שמירה');
      await side.locator('[data-remove-place="west"]').click();
      await expect(side.locator('[data-target-gone]')).toHaveCount(0);
      await ed.locator('[data-editor-save]').click();
      await expect.poll(() => sent(page)).toHaveLength(2);
      expect((await sent(page))[1].target).toMatchObject({ places: [{ kind: 'floor', id: 'f1' }], excluded: ['reg_light.hall_3'] });
    });

    test('the details: the place, who is in, no hint of devices that the viewer may not see, and why a run was not done', async ({ page }) => {
      await boot(page, size);
      const id = await save(page, draft(FLOOR, [time('22:00:00')]),
        "now.others = true; now.runs = [{ started_at: new Date().toISOString(), slot: 0, result: 'late', detail: null }, { started_at: new Date().toISOString(), slot: 0, result: 'sent', detail: { sent: 12, lost: 0 } }, { started_at: new Date().toISOString(), slot: 0, result: 'sent', detail: { sent: 3, lost: 2, manual: true } }]");
      await page.evaluate(async (id) => {
        const { store } = window as unknown as { store: { get: (id: string) => Promise<unknown>; status: () => Promise<unknown> } };
        document.body.append(Object.assign(document.createElement('schedule-drawer'), { schedule: await store.get(id), status: await store.status(), open: true }));
      }, id);
      const d = page.locator('schedule-drawer');
      await expect(d.locator('[data-section="target"] [data-target-line]')).toHaveText(/קומה 1 · תאורה/);
      await expect(d.locator('[data-target-now]'), 'the same words with and without more devices there').toHaveText(/^\s*5 התקנים נכללים עכשיו\.\s+התקן חדש מהסוג הזה \(תאורה\) יצטרף לבד\.\s*$/);
      await expect(d.locator('[data-target-run]')).toHaveText([/לא בוצע: עברו יותר מ־10 דקות מהשעה/, /נשלח ל־12 התקנים$/, /הרצה ידנית\s*נשלח ל־3 התקנים\. 2 התקנים דולגו, כי למי ששמר אין יותר הרשאה אליהם\.$/]);
      expect(await d.locator('[data-target-run] .what').evaluateAll((all) => all.filter((e) => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().left < 0).length), 'a long line is not cut').toBe(0);
      await expect(d.locator('[data-slot-row]')).toContainText('קומה 1');
      await expect(d.locator('[data-slot-row]')).not.toContainText('ללא התקן');
      await expect(d.locator('[data-open-picker]'), 'the details change nothing').toHaveCount(0);
      await d.locator('[data-open-members]').click();
      await expect(d.locator('[data-member]')).toHaveCount(5);
      await expect(d.locator('[data-leave-out]')).toHaveCount(0);
      expect(await fits(page)).toBe(true);
      await shot(page, 'details', size);
    });
  });
}

const DESKTOP = SIZES[3];

for (const size of SIZES)
  test(`${size.name}: a schedule that does nothing now is not called valid above the words that say so`, async ({ page }) => {
    await boot(page, size);
    const id = await save(page, draft({ ...FLOOR, places: [{ kind: 'sub_area', id: 'west' }] }, [time('22:00:00')]));
    const ed = await edit(page, id);
    await tab(ed, size, 'settings');
    await expect(ed.locator('[data-target-gone="west"]')).toBeVisible();
    await expect(ed.locator('[data-target]'), 'perhaps only its floor was deleted, so it is not called a sub-area').toContainText('המקום נמחק, ולכן התזמון לא מפעיל בו דבר.');
    await expect(ed.locator('[data-validation-status]')).toBeHidden();
    await ed.locator('[data-editor-name]').fill('שם אחר');
    await ed.locator('[data-editor-save]').click();
    await expect.poll(() => sent(page), 'a new name can still be saved').toHaveLength(1);
  });

test('the general list of runs says why one was not done, when the list of the place cannot be read', async ({ page }) => {
  await boot(page, DESKTOP);
  const id = await save(page, draft(FLOOR, [time('22:00:00')]));
  await page.evaluate(async (id) => {
    const { store } = window as unknown as { store: { get: (id: string) => Promise<unknown>; status: () => Promise<unknown>; runs: () => Promise<unknown>; targetNow: () => Promise<never> } };
    store.targetNow = async () => { throw new Error('away'); };
    store.runs = async () => ({ items: [{ id: 'r1', schedule_id: id, schedule_name: '', slot_index: 0, started_at: new Date().toISOString(), settled_at: null, result: 'not_confirmed', via: 'component', sensitive: false, detail: { not_done: 'busy', entities: [] } }] });
    document.body.append(Object.assign(document.createElement('schedule-drawer'), { schedule: await store.get(id), status: await store.status(), open: true }));
  }, id);
  const d = page.locator('schedule-drawer');
  await expect(d.locator('[data-section="runs"]')).toContainText('לא בוצע: פעולה אחרת עוד רצה');
  await expect(d.locator('[data-section="runs"]')).not.toContainText('לא אושר');
  await expect(d.locator('[data-target-failed]')).toBeVisible();
});

test('a run that is still being sent is read again', async ({ page }) => {
  await boot(page, DESKTOP);
  await page.clock.install();
  const id = await save(page, draft(FLOOR, [time('22:00:00')]), "window.reads = (window.reads || 0) + 1; now.runs = [{ started_at: new Date().toISOString(), slot: 0, result: 'sent', detail: window.reads > 1 ? { sent: 90 } : { sent: 40, open: true } }]");
  await page.evaluate(async (id) => { const { store } = window as unknown as { store: { get: (id: string) => Promise<unknown>; status: () => Promise<unknown> } }; document.body.append(Object.assign(document.createElement('schedule-drawer'), { schedule: await store.get(id), status: await store.status(), open: true })); }, id);
  const run = page.locator('schedule-drawer [data-target-run] .what');
  await page.clock.runFor(1000);
  await expect(run).toHaveText('נשלח ל־40 התקנים. השליחה נמשכת.');
  await page.clock.runFor(11_000);
  await expect(run).toHaveText('נשלח ל־90 התקנים');
  await page.clock.runFor(30_000);
  expect(await page.evaluate(() => (window as unknown as { reads: number }).reads), 'a run that ended is not read again').toBe(2);
});

test('REVIEW-FIXES-2870: a run that is still being sent is read again also after a reading that failed', async ({ page }) => {
  await boot(page, DESKTOP);
  await page.clock.install();
  const id = await save(page, draft(FLOOR, [time('22:00:00')]), "window.reads = (window.reads || 0) + 1; if (window.reads === 2) throw new Error('offline'); now.runs = [{ started_at: new Date().toISOString(), slot: 0, result: 'sent', detail: window.reads > 2 ? { sent: 90 } : { sent: 40, open: true } }]");
  await page.evaluate(async (id) => { const { store } = window as unknown as { store: { get: (id: string) => Promise<unknown>; status: () => Promise<unknown> } }; document.body.append(Object.assign(document.createElement('schedule-drawer'), { schedule: await store.get(id), status: await store.status(), open: true })); }, id);
  const run = page.locator('schedule-drawer [data-target-run] .what');
  await page.clock.runFor(1000);
  await expect(run).toHaveText('נשלח ל־40 התקנים. השליחה נמשכת.');
  await page.clock.runFor(11_000);
  await expect.poll(() => page.evaluate(() => (window as unknown as { reads: number }).reads)).toBe(2);
  await expect(run, 'what is known stays').toHaveText('נשלח ל־40 התקנים. השליחה נמשכת.');
  await page.clock.runFor(11_000);
  await expect(run).toHaveText('נשלח ל־90 התקנים');
  await page.clock.runFor(30_000);
  expect(await page.evaluate(() => (window as unknown as { reads: number }).reads), 'a run that ended is not read again').toBe(3);
});

test('one that does not answer is not counted with those that are off', async ({ page }) => {
  await boot(page, DESKTOP);
  await page.evaluate(() => {
    const { store } = window as unknown as { store: { targetPreview: (t: unknown) => Promise<{ members: { on: boolean | null }[]; slots: { count: number; send: number; no_answer?: number }[] }> } };
    const was = store.targetPreview.bind(store);
    store.targetPreview = async (t) => { const now = await was(t); now.members.forEach((m, i) => (m.on = i < 2 ? null : i === 2)); now.slots = now.slots.map((s) => ({ ...s, send: 1, no_answer: 2 })); return now; };
  });
  const ed = await edit(page);
  await ed.locator('[data-add-slot]').click();
  const p = await area(ed);
  await box(p, 'floor:f1').click();
  await expect(p.locator('[data-area-line]')).toHaveText('5 התקנים נכללים עכשיו · אחד מהם דולק · 2 לא עונים');
  await shot(page, 'no-answer-choice', DESKTOP);
  await p.locator('[data-picker-ok]').click();
  await ed.locator('[data-editor-name]').fill('ערב');
  await expect(ed.locator('[data-target-effect]')).toContainText('2 כבר');
  await expect(ed.locator('[data-target-effect]')).toContainText('2 התקנים לא עונים עכשיו.');
  await shot(page, 'no-answer-editor', DESKTOP);
});

test('the open details show a run right after "run now", and after an update of the schedules', async ({ page }) => {
  await boot(page, DESKTOP);
  const id = await save(page, draft(FLOOR, [time('22:00:00')]), "now.runs = Array.from({ length: window.ran || 0 }, (_, i) => ({ started_at: new Date(Date.now() - i * 60000).toISOString(), slot: 0, result: 'sent', detail: { sent: 5 - i, manual: true } }))");
  await page.evaluate(async (id) => {
    const w = window as unknown as { ran: number; store: { get: (id: string) => Promise<unknown>; status: () => Promise<unknown>; run: (...a: unknown[]) => Promise<unknown> } };
    const was = w.store.run.bind(w.store);
    w.ran = 0;
    w.store.run = async (...a) => { const r = await was(...a); w.ran += 1; return r; };
    const el = Object.assign(document.createElement('schedule-drawer'), { schedule: await w.store.get(id), status: await w.store.status(), open: true });
    // as the list screen does: the answer of the details becomes the schedule of the window
    el.addEventListener('changed', (e) => { const s = (e as CustomEvent<{ schedule: never }>).detail.schedule; if (s) el.schedule = s; });
    document.body.append(el);
  }, id);
  const d = page.locator('schedule-drawer');
  const runs = d.locator('[data-target-run]');
  await expect(d.locator('[data-section="runs"]')).toContainText('אין הרצות');
  await d.locator('[data-drawer-run]').click();
  await d.locator('[data-run-confirm]').click();
  await expect(runs).toHaveCount(1);
  await expect(runs.first()).toContainText('נשלח ל־5 התקנים');

  await page.evaluate(async (id) => {
    const w = window as unknown as { ran: number; store: { get: (id: string) => Promise<unknown> } };
    w.ran = 2;
    Object.assign(document.querySelector('schedule-drawer')!, { schedule: await w.store.get(id) }); // the same version, read again
  }, id);
  await expect(runs).toHaveCount(2);
});

test('REVIEW-FIXES-2870: the runs that are on the window stay when a later reading of them fails', async ({ page }) => {
  await boot(page, DESKTOP);
  await page.evaluate(async () => {
    const w = window as unknown as { bad: boolean; asked: number; id: string; store: { items: { id: string; target?: unknown }[]; get: (id: string) => Promise<unknown>; status: () => Promise<unknown>; runs: (q: unknown) => Promise<unknown> } };
    w.id = w.store.items.find((s) => !s.target)!.id;
    w.asked = 0;
    w.store.runs = async () => { w.asked += 1; if (w.bad) throw new Error('offline'); return { items: [{ schedule_id: w.id, started_at: new Date().toISOString(), via: 'run_now', result: 'executed', detail: {} }] }; };
    document.body.append(Object.assign(document.createElement('schedule-drawer'), { schedule: await w.store.get(w.id), status: await w.store.status(), open: true }));
  });
  const runs = page.locator('schedule-drawer [data-drawer-runs]');
  await expect(runs).toContainText('הרצה ידנית');
  const before = await page.evaluate(() => (window as unknown as { asked: number }).asked);
  await page.evaluate(async () => {
    const w = window as unknown as { bad: boolean; id: string; store: { get: (id: string) => Promise<unknown> } };
    w.bad = true;
    Object.assign(document.querySelector('schedule-drawer')!, { schedule: await w.store.get(w.id) }); // the same version, read again
  });
  await expect.poll(() => page.evaluate(() => (window as unknown as { asked: number }).asked)).toBeGreaterThan(before);
  await page.waitForTimeout(200);
  await expect(runs).toContainText('הרצה ידנית');
  await expect(runs).not.toContainText('אין הרצות');
});

test('a bridge that cannot do it yet: the key waits and the reason is written', async ({ page }) => {
  await boot(page, DESKTOP);
  await page.evaluate(() => { const { store } = window as unknown as { store: { status: () => Promise<{ capabilities: object }> } }; const was = store.status.bind(store); store.status = async () => { const s = await was(); return { ...s, capabilities: { ...s.capabilities, area_target: false } }; }; });
  const ed = await edit(page);
  await ed.locator('[data-open-picker]').click();
  const p = ed.locator('schedule-entity-picker');
  await expect(p.locator('[data-mode="area"]')).toBeDisabled();
  await expect(p.locator('[data-area-why]')).toHaveText('נדרש עדכון של רכיב החיבור כדי לתזמן אזור שלם. עד אז בוחרים התקנים.');
  await shot(page, 'old-bridge', DESKTOP);
});

test('a bridge that is not connected is not called an old one', async ({ page }) => {
  await boot(page, DESKTOP);
  await page.evaluate(() => { const { store } = window as unknown as { store: { status: () => Promise<{ capabilities: object }> } }; const was = store.status.bind(store); store.status = async () => { const s = await was(); return { ...s, write_block: 'bridge_unpaired', capabilities: { ...s.capabilities, area_target: false } }; }; });
  const ed = await edit(page);
  await ed.locator('[data-open-picker]').click();
  await expect(ed.locator('schedule-entity-picker [data-area-why]')).toHaveText('רכיב החיבור לא מחובר, ולכן אי אפשר עכשיו לתזמן אזור שלם.');
});

test('only what may be turned off: a slot that turns on is an error, and cannot be chosen again', async ({ page }) => {
  await boot(page, DESKTOP);
  const ed = await edit(page);
  await ed.locator('[data-add-slot]').click();
  await ed.locator('[data-editor-name]').fill('מסכים');
  const p = await area(ed);
  await p.locator('[data-kind="lighting"]').click();
  await expect(p.locator('[data-area-line]')).toHaveText('עוד לא נבחר מקום');
  await p.locator('[data-kind="screens"]').click();
  await expect(p.locator('[data-off-only]')).toHaveText('באזור שלם אפשר רק לכבות את הטלוויזיות והנגנים שבו.');
  await box(p, 'floor:f1').click();
  await expect(p.locator('[data-area-line]')).toContainText('עכשיו');
  await p.locator('[data-picker-ok]').click();
  await ed.locator('[data-editor-save]').click();
  await expect(ed.locator('[data-validation-status]')).toContainText('באזור שלם אפשר רק לכבות את הטלוויזיות והנגנים שבו.');
  expect(await sent(page)).toHaveLength(0);
  await ed.locator('schedule-slot-panel [data-turn="off"]').click();
  await expect(ed.locator('schedule-slot-panel [data-turn="on"]')).toBeDisabled();
  await ed.locator('[data-editor-save]').click();
  await expect.poll(() => sent(page)).toHaveLength(1);
});

test('televisions, speakers and players are named before the save, each can be left out, and a slot that turns on does not take them', async ({ page }) => {
  await boot(page, DESKTOP);
  await page.evaluate(() => { const w = window as unknown as { DEMO_ENTITIES: { entity_id: string; class: string }[] }; for (let i = w.DEMO_ENTITIES.length; i--; ) if (w.DEMO_ENTITIES[i].class === 'media' && w.DEMO_ENTITIES[i].entity_id !== 'media_player.hall') w.DEMO_ENTITIES.splice(i, 1); w.DEMO_ENTITIES.push(Object.assign({ entity_id: 'media_player.amp', name: 'מגבר לובי', domain: 'media_player', class: 'media' }, { area_id: 'hall', area_name: 'אולם', floor_id: 'f1', floor_name: 'קומה 1' })); });
  const id = await save(page, draft(FLOOR, [time('22:00:00')]));
  const ed = await edit(page, id);
  await ed.locator('[data-open-picker]').click();
  const p = ed.locator('schedule-entity-picker');
  await expect(p.locator('[data-area-line]')).toContainText('5 התקנים');
  await expect(p.locator('[data-area-players]')).toHaveCount(0);
  await p.locator('[data-kind="screens"]').click();
  await expect(p.locator('[data-area-players]')).toHaveText('הכיבוי כולל גם 2 טלוויזיות, מגברים, רמקולים ונגנים: טלוויזיה, מגבר לובי.');
  await shot(page, 'players', DESKTOP);
  await p.locator('[data-area-members]').click();
  const players = p.locator('[data-group="players"]');
  await expect(players.locator('[data-member]')).toHaveCount(2);
  await expect(players.locator('[data-players-note]')).toHaveText('ייכבו בכיבוי, ולא נכללים בהדלקה. אפשר להחריג כל אחד.');
  await shot(page, 'players-list', DESKTOP);
  await players.locator('[data-member="media_player.amp"] [data-leave-out]').click();
  await p.locator('[data-members-back]').click();
  await expect(p.locator('[data-area-players]')).toHaveText('הכיבוי כולל גם את טלוויזיה.');
  await p.locator('[data-picker-ok]').click();
  await expect(ed.locator('[data-target-players]')).toContainText('הכיבוי כולל גם את טלוויזיה.');
  await expect(ed.locator('[data-target-effect]')).toContainText('חל על 6 התקנים.');
  await ed.locator('[data-view-btn="table"]').click();
  await ed.locator('schedule-table-view [data-cell="turn"]').selectOption('on');
  await expect(ed.locator('[data-target-effect]')).toContainText('חל על 5 התקנים.');
  await expect(ed.locator('[data-target-players]')).toHaveCount(0);
});

test('nothing that is typed while a save is on its way is lost when its answer comes', async ({ page }) => {
  await boot(page, DESKTOP);
  const id = await save(page, draft(FLOOR, [time('22:00:00')]));
  await page.evaluate(() => {
    const w = window as unknown as { go: () => void; store: { update: (...a: unknown[]) => Promise<unknown> } };
    const was = w.store.update.bind(w.store), wait = new Promise<void>((done) => (w.go = done));
    w.store.update = async (...a) => { const r = was(...a); await wait; return r; };
  });
  const ed = await edit(page, id);
  const name = ed.locator('[data-editor-name]');
  await name.fill('ערב ראשון');
  await ed.locator('[data-editor-save]').click();
  await expect.poll(() => sent(page)).toHaveLength(1);
  const at = (await name.boundingBox())!;
  await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2);
  await page.keyboard.type(' ועוד');
  const typed = await name.inputValue();
  await page.evaluate(() => (window as unknown as { go: () => void }).go());
  await expect(ed.locator('[data-editor-save]'), 'the save has ended').toHaveText('שמירה');
  await expect(name, 'what the field took is still there').toHaveValue(typed);
  await name.fill('ערב שני');
  await ed.locator('[data-editor-save]').click();
  await expect.poll(async () => (await sent(page)).map((d) => d.name)).toEqual(['ערב ראשון', 'ערב שני']);
});

test('from devices to a floor and back: each slot keeps turning on or off', async ({ page }) => {
  await boot(page, DESKTOP);
  const act = (service: string) => ({ service, entity_id: 'light.yard', data: {} });
  const id = await save(page, draft(null, [time('08:00:00', act('light.turn_on')), time('22:00:00', act('light.turn_off'))]));
  const ed = await edit(page, id);
  let p = await area(ed);
  await box(p, 'floor:f1').click();
  await p.locator('[data-picker-ok]').click();
  await ed.locator('[data-editor-save]').click();
  await expect.poll(() => sent(page)).toHaveLength(1);
  expect((await sent(page))[0]).toMatchObject({ target: { slots: ['on', 'off'] }, slots: [{ actions: [] }, { actions: [] }] });
  await expect(ed.locator('[data-editor-save]'), 'the save has ended').toHaveText('שמירה');
  await expect(ed.locator('[data-editor-save]').getByRole('button')).toBeDisabled();
  await ed.locator('[data-open-picker]').click();
  p = ed.locator('schedule-entity-picker');
  await p.locator('[data-mode="devices"]').click();
  await expect(p.locator('[data-picker-ok]').getByRole('button'), 'no device: the floor is not dropped by mistake').toBeDisabled();
  await p.locator('[data-picker-item="light.lobby"] input').check();
  await p.locator('[data-picker-ok]').click();
  await ed.locator('[data-editor-save]').click();
  await expect.poll(() => sent(page)).toHaveLength(2);
  const d = (await sent(page))[1];
  expect('target' in d).toBe(false);
  expect(d.slots.map((s) => s.actions)).toEqual([[{ service: 'light.turn_on', entity_id: 'light.lobby', data: {} }], [{ service: 'light.turn_off', entity_id: 'light.lobby', data: {} }]]);
});

test('a refusal of the server stops the confirmation, and a place that is not there any more is taken off first', async ({ page }) => {
  await boot(page, DESKTOP);
  const id = await save(page, draft({ ...FLOOR, places: [...FLOOR.places, { kind: 'area', id: 'west' }] }, [time('22:00:00')]));
  const ed = await edit(page, id);
  await ed.locator('[data-open-picker]').click();
  const p = ed.locator('schedule-entity-picker'), ok = p.locator('[data-picker-ok]').getByRole('button');
  await expect(p.locator('[data-missing="west"]')).toBeVisible();
  await expect(ok).toBeDisabled();
  await p.locator('[data-missing="west"]').getByRole('button').click();
  await expect(p.locator('[data-area-line]')).toContainText('5 התקנים נכללים עכשיו');
  await expect(ok).toBeEnabled();
  await page.evaluate(() => { const { store } = window as unknown as { store: { targetPreview: () => Promise<never>; get: (id: string) => Promise<unknown> } }; store.targetPreview = async () => { let e: unknown; await store.get('no-such').catch((x: unknown) => (e = x)); throw Object.assign(e as object, { status: 422 }); }; });
  await box(p, 'floor:f0').click();
  await expect(p.locator('[data-area-error]')).toBeVisible();
  await expect(ok).toBeDisabled();
});

test('the list names the place in its row, finds it by its floor, and names it in the recycle bin', async ({ page }) => {
  await boot(page, DESKTOP);
  const id = await save(page, draft(FLOOR, [time('22:00:00')], 'כיבוי קומה'));
  await page.evaluate(() => document.body.append(document.createElement('devices-schedules')));
  const row = page.locator(`devices-schedules [data-schedule="${id}"]`);
  await expect(row).toContainText('קומה 1 · תאורה');
  await expect(row).not.toContainText('ללא התקן');
  await page.locator('devices-schedules [data-floor="f1"]').click();
  await expect(row).toBeVisible();
  await page.locator('devices-schedules [data-floor="f0"]').click();
  await expect(row).toHaveCount(0);
  await page.evaluate(async (id) => {
    const { store } = window as unknown as { store: { get: (id: string) => Promise<{ revision: string }>; remove: (id: string, rev: string) => Promise<unknown> } };
    await store.remove(id, (await store.get(id)).revision);
    (document.querySelector('devices-schedules') as unknown as { go: (sub: string) => void }).go('trash');
  }, id);
  await expect(page.locator('devices-schedules [data-trash-item]').filter({ hasText: 'כיבוי קומה' })).toContainText('קומה 1 · תאורה');
});

for (const size of SIZES) {
  test(`${size.name}: a schedule whose place is not in the system is marked in the list, the details, the review list and the editor`, async ({ page }) => {
    await boot(page, size);
    const id = await save(page, draft(FLOOR, [time('22:00:00')], 'כיבוי ישן'));
    const words = 'המקום של התזמון לא נמצא במערכת, ולכן הוא לא מפעיל כלום. מחקו אותו וצרו תזמון חדש.';
    await page.evaluate(({ id, words }) => {
      type Row = { id: string; can: object };
      const { store } = window as unknown as { store: { get: (id: string) => Promise<Row>; list: (...a: unknown[]) => Promise<{ items: Row[] }>; review: () => Promise<unknown> } };
      const lost = (s: Row) => (s.id !== id ? s : { ...s, target: null, entities: [], can: { ...s.can, edit: false, run: false, copy: false }, warnings: [{ path: 'target', code: 'place_unknown', message: words }],
        slots: [{ index: 0, start: { kind: 'fixed', time: '22:00', raw: '22:00:00' }, stop: null, conditions: null, supported: false, unsupported: [{ path: 'slots[0]', code: 'service_unknown', message: 'פעולה לא מוכרת' }],
          actions: [{ service: 'smplwise_bridge.run_target', entity_id: null, data: { target_id: 't1' }, class: 'other', sensitive: false, lowering: false, invalid: null, blocked: null }] }] });
      const get = store.get.bind(store), list = store.list.bind(store);
      store.get = async (x) => lost(await get(x));
      store.list = async (...a) => { const r = await list(...a); return { ...r, items: r.items.map(lost) }; };
      store.review = async () => ({ items: [{ schedule: await store.get(id), issues: ['place_unknown'] }] });
      document.body.append(document.createElement('devices-schedules'));
    }, { id, words });
    const list = page.locator('devices-schedules');
    const row = list.locator(`[data-schedule="${id}"]`);
    if (size.name === 'phone') await list.locator('[data-filter="q"]').fill('כיבוי ישן'); // one row on a page of this height
    await expect(row).toContainText('המקום לא נמצא במערכת');
    const mark = row.locator('[data-place-unknown]');
    await expect(mark).toHaveText('המקום לא נמצא');
    expect(await mark.evaluate((e) => e.scrollWidth <= e.clientWidth + 1), 'the mark is not cut').toBe(true);
    expect(await fits(page)).toBe(true);
    await shot(page, 'unknown-list', size);
    await page.evaluate(() => (document.querySelector('devices-schedules') as unknown as { go: (sub: string) => void }).go('review'));
    await expect(list.locator('[data-issue="place_unknown"]')).toHaveText('המקום של התזמון לא נמצא במערכת');
    await list.evaluate((el) => el.remove());

    await page.evaluate(async (id) => {
      const { store } = window as unknown as { store: { get: (id: string) => Promise<unknown>; status: () => Promise<unknown> } };
      document.body.append(Object.assign(document.createElement('schedule-drawer'), { schedule: await store.get(id), status: await store.status(), open: true }));
    }, id);
    const d = page.locator('schedule-drawer');
    await expect(d.locator('[data-drawer-warning]')).toHaveText(words);
    await expect(d.locator('[data-slot-row]')).not.toContainText('פעולה לא מוכרת');
    await expect(d).not.toContainText('smplwise_bridge');
    await expect(d).not.toContainText('ללא התקן');
    await shot(page, 'unknown-details', size);
    await d.evaluate((el) => el.remove());

    const ed = await edit(page, id);
    await tab(ed, size, 'settings');
    await expect(ed.locator('[data-devices]')).toContainText(words);
    await expect(ed.locator('[data-validation-status]')).not.toContainText('תקין');
    await expect(ed).not.toContainText('smplwise_bridge');
    await shot(page, 'unknown-editor', size);
  });
}

// FLOOR-SUBAREAS-2850: the hall is in a sub-area of floor 1; the other rooms of the floor are in none
const divide = (page: Page) => page.evaluate(() => {
  for (const e of (window as unknown as { DEMO_ENTITIES: { area_id: string; sub_area_id?: string; sub_area_name?: string }[] }).DEMO_ENTITIES) if (e.area_id === 'hall') Object.assign(e, { sub_area_id: 'west', sub_area_name: 'אגף מערב' });
});
for (const size of SIZES) {
  test(`${size.name}: a sub-area is chosen between its floor and its rooms, and saved as a sub-area`, async ({ page }) => {
    await boot(page, size);
    await divide(page);
    const ed = await edit(page);
    await ed.locator('[data-add-slot]').click();
    await tab(ed, size, 'settings');
    await ed.locator('[data-editor-name]').fill('ערב באגף');
    const p = await area(ed);
    await p.locator('[data-place="floor:f1"] .x').click();
    expect(await p.locator('[data-place]').evaluateAll((all) => all.map((e) => (e as HTMLElement).dataset.place)).then((k) => k.slice(k.indexOf('floor:f1') + 1)[0]), 'before the rooms that are in none').toBe('sub_area:west');
    await expect(p.locator('[data-place="area:hall"]')).toHaveCount(0);
    await p.locator('[data-place="sub_area:west"] .x').click();
    await box(p, 'sub_area:west').click();
    expect([await heard(p, 'floor:f1'), await heard(p, 'sub_area:west'), await heard(p, 'area:hall')]).toEqual(['mixed', 'true', 'true']);
    await expect(box(p, 'area:hall')).toBeDisabled();
    await expect(p.locator('[data-area-line]')).toContainText('4 התקנים נכללים עכשיו');
    expect(await fits(page)).toBe(true);
    await shot(page, 'sub-area', size);
    await p.locator('[data-picker-ok]').click();
    await expect(ed.locator('[data-target-line]')).toHaveText(/אגף מערב · תאורה/);
    await ed.locator('[data-editor-save]').click();
    await expect.poll(() => sent(page)).toHaveLength(1);
    expect((await sent(page))[0].target).toMatchObject({ places: [{ kind: 'sub_area', id: 'west' }] });
  });
}

test('a saved sub-area: named with its floor in the list, found by its room, and kept when it has no rooms now', async ({ page }) => {
  await boot(page, DESKTOP);
  await divide(page);
  const id = await save(page, draft({ ...FLOOR, places: [{ kind: 'sub_area', id: 'west' }] }, [time('22:00:00')], 'כיבוי אגף'));
  await page.evaluate(() => document.body.append(document.createElement('devices-schedules')));
  const row = page.locator(`devices-schedules [data-schedule="${id}"]`);
  await expect(row).toContainText('קומה 1 · אגף מערב · תאורה');
  await page.locator('devices-schedules [data-floor="f1"]').click();
  await expect(row).toBeVisible();
  await page.locator('devices-schedules').evaluate((el) => el.remove());

  // the last room was taken out of it: the server does not offer it, and says of the schedule that the place is empty
  await page.evaluate((id) => {
    const w = window as unknown as { DEMO_ENTITIES: { sub_area_id?: string }[]; store: { get: (id: string) => Promise<{ id: string; target: object }>; targetNow: (id: string) => Promise<object>; targetPreview: (t: object) => Promise<object> } };
    for (const e of w.DEMO_ENTITIES) delete e.sub_area_id;
    const place = { kind: 'sub_area', id: 'west', name: 'אגף מערב', state: 'empty', floor_id: null, floor_name: null, area_ids: [] };
    const get = w.store.get.bind(w.store), now = w.store.targetNow.bind(w.store), ask = w.store.targetPreview.bind(w.store);
    w.store.get = async (x) => { const s = await get(x); return s.id === id ? { ...s, target: { ...s.target, places: [place] } } : s; };
    w.store.targetNow = async (x) => ({ ...(await now(x)), state: 'empty', places: [place] });
    w.store.targetPreview = async (t) => ({ ...(await ask({ ...t, places: [{ kind: 'floor', id: 'f1' }] })), state: 'empty', members: [], places: [place] });
  }, id);
  const ed = await edit(page, id);
  await expect(ed.locator('[data-target-line]')).toHaveText(/אגף מערב/);
  await ed.locator('[data-open-picker]').click();
  const p = ed.locator('schedule-entity-picker');
  await expect(p.locator('[data-emptied="west"]')).toContainText('אגף מערב');
  await expect(p.locator('[data-emptied="west"]')).toContainText('אין בו כרגע חדרים שאפשר לבחור. חדר שיתווסף אליו ייכלל בתזמון.');
  await expect(p.locator('[data-missing]')).toHaveCount(0);
  await expect(p.locator('[data-picker-ok]').getByRole('button')).toBeEnabled();
  await shot(page, 'sub-area-empty', DESKTOP);
  await p.locator('[data-picker-ok]').click();
  await expect(ed.locator('[data-target-line]'), 'its name stays').toHaveText(/אגף מערב/);
  await ed.locator('[data-open-picker]').click();
  await expect(p.locator('[data-emptied="west"]'), 'and it is not lost when the list opens again').toBeVisible();
  await p.locator('[data-emptied="west"]').getByRole('button').click();
  await expect(p.locator('[data-area-line]')).toHaveText('עוד לא נבחר מקום');
});

// ---- the review of the screen (30.12): whose rights the schedule acts by, a refusal that is not hidden, and a check that can be asked for again

type Demo = { store: Record<string, (...a: unknown[]) => Promise<Record<string, unknown>>>; hold?: () => void };
/** The one who saved it reaches one device there; whoever is here now reaches all five. */
const BY_DANA = "now.saved_by = 'dana'; now.members = now.members.slice(0, 1)";
const details = (page: Page, id: string) => page.evaluate(async (id) => {
  const { store } = window as unknown as Demo;
  document.body.append(Object.assign(document.createElement('schedule-drawer'), { schedule: await store.get(id), status: await store.status(), open: true }));
}, id);

for (const size of SIZES) {
  test(`${size.name}: a change of the place by another person says before the save whose rights will count, and how many devices before and after`, async ({ page }) => {
    await boot(page, size);
    const id = await save(page, draft(FLOOR, [time('22:00:00')]), BY_DANA);
    const ed = await edit(page, id);
    await tab(ed, size, 'settings');
    await expect(ed.locator('[data-target-by]')).toHaveText('פועל לפי ההרשאות של dana.');
    await expect(ed.locator('[data-target-now]')).toContainText('התקן אחד נכלל עכשיו');
    await ed.locator('[data-editor-name]').fill('שם אחר');
    await ed.locator('[data-editor-save]').click();
    await expect.poll(() => sent(page), 'a new name leaves it with the one who saved it, so nothing is asked').toHaveLength(1);
    await page.locator('schedule-editor').evaluate((el) => el.remove());

    const again = await edit(page, id);
    await tab(again, size, 'board');
    await again.locator('[data-add-slot]').click();
    await tab(again, size, 'settings');
    await expect(again.locator('[data-target-takes]')).toHaveText(/אחרי השמירה הוא יפעל לפי ההרשאות שלך\.\s*התקנים שנכללים: 1 עכשיו, 5 אחרי השמירה\./);
    await again.locator('[data-editor-save]').click();
    const ask = again.locator('[data-takes-dialog]');
    await expect(ask).toContainText('עכשיו הוא פועל לפי ההרשאות של dana. אחרי השמירה הוא יפעל לפי ההרשאות שלך.');
    await expect(ask).toContainText('התקנים שנכללים: 1 עכשיו, 5 אחרי השמירה.');
    expect(await sent(page), 'nothing was saved yet').toHaveLength(1);
    expect(await fits(page)).toBe(true);
    await shot(page, 'takes', size);
    await ask.locator('[data-takes-cancel]').click();
    expect(await sent(page)).toHaveLength(1);
    await again.locator('[data-editor-save]').click();
    await ask.locator('[data-takes-ok]').click();
    await expect.poll(() => sent(page)).toHaveLength(2);
  });

  test(`${size.name}: hours that the server holds in another order than the clock go back in its order, so a new name leaves the schedule with the one who saved it`, async ({ page }) => {
    await boot(page, size);
    const id = await save(page, draft({ ...FLOOR, slots: ['on', 'off'] }, [time('sunset+00:00:00'), time('18:00:00')]), BY_DANA);
    const ed = await edit(page, id);
    await tab(ed, size, 'settings');
    await expect(ed.locator('[data-target-by]')).toHaveText('פועל לפי ההרשאות של dana.');
    await ed.locator('[data-editor-name]').fill('שם אחר');
    // each coming run is told of the hour that is shown there
    await expect.poll(() => ed.evaluate((el) => {
      const { preview, draft } = el as unknown as { preview: { upcoming: { at: string; slot_index: number }[] } | null; draft: { slots: { start: string }[] } };
      return [...new Set((preview?.upcoming ?? []).map((u) => `${new Date(u.at).toTimeString().slice(0, 5)} ${draft.slots[u.slot_index]?.start}`))].sort();
    })).toEqual(['18:00 18:00:00', '18:12 sunset+00:00:00']);
    expect(await ed.evaluate((el) => (el as unknown as { draft: { slots: { start: string }[] } }).draft.slots.map((s) => s.start)), 'on the screen by the clock').toEqual(['18:00:00', 'sunset+00:00:00']);
    await expect(ed.locator('[data-target-takes]')).toHaveCount(0);
    await ed.locator('[data-editor-save]').click();
    await expect.poll(() => sent(page)).toHaveLength(1);
    const [now] = (await sent(page)) as unknown as { name: string; slots: { start: string }[]; target: { slots: string[] } }[];
    expect([now.name, now.slots.map((s) => s.start), now.target.slots]).toEqual(['שם אחר', ['sunset+00:00:00', '18:00:00'], ['on', 'off']]);
  });

  test(`${size.name}: one of two places was deleted, and a change is refused: the deleted one is still named and can be removed`, async ({ page }) => {
    await boot(page, size);
    const id = await save(page, draft({ ...FLOOR, places: [...FLOOR.places, { kind: 'area', id: 'west' }] }, [time('22:00:00')]));
    const ed = await edit(page, id);
    await tab(ed, size, 'board');
    await ed.locator('[data-add-slot]').click();
    await tab(ed, size, 'settings');
    const side = ed.locator('[data-target]');
    await expect(side.locator('[data-target-failed]'), 'the words of the refusal').toHaveText('אחד המקומות שנבחרו לא נמצא.');
    await expect(side.locator('[data-target-gone="west"]')).toBeVisible();
    expect(await fits(page)).toBe(true);
    await shot(page, 'refused', size);
    await side.locator('[data-remove-place="west"]').click();
    await expect(side.locator('[data-target-now]')).toContainText('5 התקנים נכללים עכשיו');
    await expect(side.locator('[data-target-failed]')).toHaveCount(0);
  });
}

test('the details say whose rights the schedule acts by, and a check that failed can be asked for again', async ({ page }) => {
  await boot(page, DESKTOP);
  const id = await save(page, draft(FLOOR, [time('22:00:00')]), BY_DANA);
  await page.evaluate(() => {
    const { store } = window as unknown as Demo;
    const was = store.targetNow.bind(store);
    let n = 0;
    store.targetNow = async (x) => { if (!n++) throw new Error('no connection'); return was(x); };
  });
  await details(page, id);
  const d = page.locator('schedule-drawer');
  await expect(d.locator('[data-target-failed]')).toBeVisible();
  await d.locator('[data-target-retry]').click();
  await expect(d.locator('[data-target-by]')).toHaveText('פועל לפי ההרשאות של dana.');
  await expect(d.locator('[data-target-failed]')).toHaveCount(0);
});

test('the editor asks again after a check that failed', async ({ page }) => {
  await boot(page, DESKTOP);
  const id = await save(page, draft(FLOOR, [time('22:00:00')]));
  await page.evaluate(() => {
    const { store } = window as unknown as Demo;
    const was = store.targetNow.bind(store);
    let n = 0;
    store.targetNow = async (x) => { if (!n++) throw new Error('no connection'); return was(x); };
  });
  const ed = await edit(page, id);
  await ed.locator('[data-target-retry]').click();
  await expect(ed.locator('[data-target-now]')).toContainText('5 התקנים נכללים עכשיו');
  await expect(ed.locator('[data-target-by]')).toHaveText('פועל לפי ההרשאות שלך.');
});

test('the choice of a whole area always says that it acts only on what the person may operate', async ({ page }) => {
  await boot(page, DESKTOP);
  const p = await area(await edit(page));
  await expect(p.locator('sw-drawer')).toContainText('התזמון יפעל רק על התקנים שמותר לך להפעיל.');
});

test('a type that was closed in the settings after the save is named and can only be removed', async ({ page }) => {
  await boot(page, DESKTOP);
  const id = await save(page, draft({ ...FLOOR, kinds: ['lighting', 'switches'] }, [time('22:00:00')]));
  await page.evaluate(() => {
    const { settings } = (window as unknown as { store: { settings: { classes: string[] } } }).store;
    settings.classes = settings.classes.filter((c) => c !== 'switch');
  });
  const ed = await edit(page, id);
  await ed.locator('[data-open-picker]').click();
  const p = ed.locator('schedule-entity-picker'), ok = p.locator('[data-picker-ok]').getByRole('button');
  await expect(p.locator('[data-kind-closed="switches"]')).toContainText('מתגים');
  await expect(p.locator('[data-kind="switches"]')).toHaveCount(0);
  await expect(p.locator('[data-area-line]')).toHaveText('מסירים קודם את הסוג שנסגר.');
  await expect(ok).toBeDisabled();
  await p.locator('[data-kind-closed="switches"]').getByRole('button').click();
  await expect(p.locator('[data-kind-closed]')).toHaveCount(0);
  await expect(p.locator('[data-area-line]')).toContainText('התקנים נכללים עכשיו');
  await expect(ok).toBeEnabled();
});

test('a room that is there and is not offered is not called missing', async ({ page }) => {
  await boot(page, DESKTOP);
  const id = await save(page, draft({ ...FLOOR, places: [...FLOOR.places, { kind: 'area', id: 'store' }] }, [time('22:00:00')]));
  await page.evaluate((id) => {
    const { store } = window as unknown as Demo;
    const known = (list: unknown) => (list as { id: string }[]).map((p) => (p.id === 'store' ? { ...p, name: 'מחסן', state: 'empty' } : p));
    const get = store.get.bind(store), now = store.targetNow.bind(store), ask = store.targetPreview.bind(store);
    store.get = async (x) => { const s = await get(x); const t = s.target as { places: unknown } | null; return s.id === id && t ? { ...s, target: { ...t, places: known(t.places) } } : s; };
    store.targetNow = async (x) => { const r = await now(x); return { ...r, places: known(r.places) }; };
    store.targetPreview = async (t) => { const x = t as { places: { id: string }[] }; return ask({ ...x, places: x.places.filter((p) => p.id !== 'store') }); };
  }, id);
  const ed = await edit(page, id);
  await ed.locator('[data-open-picker]').click();
  const p = ed.locator('schedule-entity-picker');
  await expect(p.locator('[data-emptied="store"]')).toContainText('מחסן');
  await expect(p.locator('[data-emptied="store"]')).toContainText('אין בו כרגע התקנים שאפשר לבחור.');
  await expect(p.locator('[data-missing]')).toHaveCount(0);
  await expect(p.locator('[data-picker-ok]').getByRole('button')).toBeEnabled();
});

test('after the only place was removed nothing is being checked, and the hour stays one of a place', async ({ page }) => {
  await boot(page, DESKTOP);
  const id = await save(page, draft({ ...FLOOR, places: [{ kind: 'area', id: 'west' }] }, [time('22:00:00')]));
  const ed = await edit(page, id);
  await ed.locator('[data-remove-place="west"]').click();
  await expect(ed.locator('[data-target]')).toContainText('עוד לא נבחר מקום');
  await expect(ed.locator('[data-target]')).not.toContainText('בודקים מי נכלל');
  await ed.locator('[data-view-btn="table"]').click();
  await expect(ed.locator('schedule-table-view [data-cell="turn"]')).toHaveValue('off');
});

test('while the server answers, the number is not the one of the choice before', async ({ page }) => {
  await boot(page, DESKTOP);
  const ed = await edit(page);
  await ed.locator('[data-editor-name]').fill('ערב');
  await ed.locator('[data-add-slot]').click();
  const p = await area(ed);
  await box(p, 'floor:f1').click();
  await expect(p.locator('[data-area-line]')).toContainText('5 התקנים נכללים עכשיו');
  await page.evaluate(() => {
    const w = window as unknown as Demo;
    const was = w.store.targetPreview.bind(w.store);
    w.store.targetPreview = async (t) => { await new Promise<void>((r) => (w.hold = r)); return was(t); };
  });
  await box(p, 'floor:f0').click();
  await expect(p.locator('[data-area-line]')).toHaveText('בודקים מי נכלל…');
  await page.waitForFunction(() => !!(window as unknown as Demo).hold);
  await page.evaluate(() => (window as unknown as Demo).hold!());
  await expect(p.locator('[data-area-line]')).toContainText('התקנים נכללים עכשיו');
  await page.evaluate(() => { (window as unknown as Demo).hold = undefined; });
  await p.locator('[data-picker-ok]').click();
  await expect(ed.locator('[data-target]')).toContainText('בודקים מי נכלל…');
  await page.waitForFunction(() => !!(window as unknown as Demo).hold);
  await page.evaluate(() => (window as unknown as Demo).hold!());
  await expect(ed.locator('[data-target-effect]')).toContainText('חל על');

  // another change: the answer for the choice before is not shown in its place
  await ed.locator('[data-add-slot]').click();
  await expect(ed.locator('[data-target]')).toContainText('בודקים מי נכלל…');
  await expect(ed.locator('[data-target-effect]')).toHaveCount(0);
});

for (const size of SIZES)
  test(`${size.name}: a copy says that it will act by the rights of whoever makes it, with the numbers when they differ`, async ({ page }) => {
    await boot(page, size);
    const dana = await save(page, draft(FLOOR, [time('22:00:00')]), BY_DANA);
    const copy = async (id: string) => {
      await page.evaluate(async (id) => {
        document.querySelector('schedule-actions')?.remove();
        const el = document.body.appendChild(document.createElement('schedule-actions')) as unknown as { copy: (s: unknown) => void };
        el.copy(await (window as unknown as Demo).store.get(id));
      }, id);
      const d = page.locator('schedule-actions [data-dialog="copy"]');
      await expect(d.locator('[data-copy-name]')).toBeVisible();
      return d;
    };
    const d = await copy(dana);
    await expect(d.locator('[data-copy-rights] p')).toHaveText(['העותק יפעל לפי ההרשאות שלך.', 'התקנים שנכללים: 1 בתזמון המקורי, 5 בעותק.']);
    expect(await fits(page)).toBe(true);
    await shot(page, 'copy', size);

    // the numbers cannot be read: the line without them
    await page.evaluate(() => { (window as unknown as Demo).store.targetPreview = async () => { throw new Error('no connection'); }; });
    await expect((await copy(dana)).locator('[data-copy-rights] p')).toHaveText(['העותק יפעל לפי ההרשאות שלך.']);
  });

test('one day edited by itself: the days that stay keep the hours in the order of the server', async ({ page }) => {
  await boot(page, DESKTOP);
  const id = await save(page, draft({ ...FLOOR, slots: ['on', 'off'] }, [time('sunset+00:00:00'), time('18:00:00')]), BY_DANA);
  const ed = await edit(page, id);
  await expect(ed.locator('[data-target-by]')).toHaveText('פועל לפי ההרשאות של dana.');
  await ed.locator('[data-editor-name]').fill('שם אחר');
  await ed.locator('[data-split-start]').click();
  await ed.locator('[data-add-slot]').click();
  await ed.locator('[data-editor-save]').click();
  await expect(ed.locator('[data-split-takes]'), 'the day by itself has another hour').toBeVisible();
  await ed.locator('[data-split-ok]').click();
  await expect.poll(() => sent(page)).toHaveLength(2);
  const [stays, day] = (await sent(page)) as unknown as { slots: { start: string }[]; target: { slots: string[] } }[];
  expect([stays.slots.map((s) => s.start), stays.target.slots]).toEqual([['sunset+00:00:00', '18:00:00'], ['on', 'off']]);
  expect(day.slots).toHaveLength(3);
});

test('a copy waits until it is known whose schedule it is, and not for the numbers; a failed answer lets it go on', async ({ page }) => {
  await boot(page, DESKTOP);
  const id = await save(page, draft(FLOOR, [time('22:00:00')]), BY_DANA);
  const open = (fail: boolean) => page.evaluate(async ({ id, fail }) => {
    const w = window as unknown as Demo & { was?: Demo['store'][string] };
    const was = (w.was ??= w.store.targetNow.bind(w.store));
    w.store.targetNow = async (x) => { await new Promise<void>((r) => (w.hold = r)); if (fail) throw new Error('no connection'); return was(x); };
    w.store.targetPreview = () => new Promise(() => undefined);
    document.querySelector('schedule-actions')?.remove();
    (document.body.appendChild(document.createElement('schedule-actions')) as unknown as { copy: (s: unknown) => void }).copy(await w.store.get(id));
  }, { id, fail });
  const d = page.locator('schedule-actions [data-dialog="copy"]');
  for (const fail of [false, true]) {
    await open(fail);
    await expect(d.locator('[data-copy-name]')).toBeVisible();
    await expect(d.locator('[data-copy-confirm]')).toBeDisabled();
    await page.waitForFunction(() => !!(window as unknown as Demo).hold);
    await page.evaluate(() => { const w = window as unknown as Demo; w.hold!(); w.hold = undefined; });
    await expect(d.locator('[data-copy-rights] p')).toHaveText(['העותק יפעל לפי ההרשאות שלך.']);
    await expect(d.locator('[data-copy-confirm]')).toBeEnabled();
  }
});

test('a copy of my own schedule on a place, and of one on devices, says nothing of rights', async ({ page }) => {
  await boot(page, DESKTOP);
  for (const d of [draft(FLOOR, [time('22:00:00')]), draft(null, [time('22:00:00', { service: 'light.turn_off', entity_id: 'light.yard', data: {} })])]) {
    const id = await save(page, d);
    await page.evaluate(async (id) => {
      const w = window as unknown as Demo & { asked: number };
      const was = w.store.targetNow.bind(w.store);
      w.asked = 0;
      w.store.targetNow = async (x) => { const r = await was(x); w.asked += 1; return r; };
      document.querySelector('schedule-actions')?.remove();
      const s = await w.store.get(id);
      (document.body.appendChild(document.createElement('schedule-actions')) as unknown as { copy: (s: unknown) => void }).copy(s);
      if (s.target) while (!w.asked) await new Promise((r) => setTimeout(r, 20));
    }, id);
    await expect(page.locator('schedule-actions [data-copy-name]')).toBeVisible();
    await expect(page.locator('schedule-actions [data-copy-rights]')).toHaveCount(0);
    await expect(page.locator('schedule-actions [data-copy-confirm]')).toBeEnabled();
  }
});
