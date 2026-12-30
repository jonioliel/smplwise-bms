import { expect, test, type Locator, type Page } from '@playwright/test';
import { build } from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { settle } from './helpers/settle';

// PICK-WHOLE-ROOM-2850 (docs/changes/PICK-WHOLE-ROOM-2850.md): a device that the slots of a schedule do nothing with is not counted and not listed as chosen, one line
// says so, and the limit counts what a slot really gets. One press on a room starts no air conditioner and moves no shutter that nobody chose: a slot that turns off takes
// every kind, one that turns on or sets a value takes only the kinds it holds, and an empty one only lights and switches. The real editor and picker on the demo data, with one more room; every name is invented.
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem', actionTimeout: 10_000 });
test.setTimeout(90_000);

const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src');
const ORIGIN = 'http://arx.test';
const SHOTS = process.env.SW_SHOTS || '';
const SIZES = [{ name: 'phone', width: 390, height: 844 }, { name: 'desktop', width: 1440, height: 900 }];

let code: Promise<string> | null = null;
const bundle = () => (code ??= build({
  stdin: { contents: "import './design/boot'; import { DEMO_ENTITIES } from './api/schedules-mock'; import './screens/schedule-editor'; import './screens/automation-editors'; Object.assign(window, { DEMO_ENTITIES });", resolveDir: SRC, loader: 'ts', sourcefile: 'app.ts' },
  bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022', tsconfig: path.join(SRC, '../tsconfig.json'), logLevel: 'error',
  loader: { '.glb': 'empty', '.png': 'empty', '.jpg': 'empty', '.svg': 'text', '.css': 'text', '.woff2': 'empty', '.hdr': 'empty', '.ktx2': 'empty', '.wasm': 'empty' },
  define: { 'import.meta.env.BASE_URL': '"/app/"', 'import.meta.env.DEV': 'false', __ARX_BUILD__: '"test"' },
}).then((r) => r.outputFiles[0].text));

/** A new schedule without a slot, and a room "אולם" with so many lights and televisions. */
async function open(page: Page, size: (typeof SIZES)[number], lights: number, tvs: number, slots: unknown[] = [], mixed = false): Promise<Locator> {
  const js = await bundle();
  await page.setViewportSize(size);
  await page.route(`${ORIGIN}/**`, async (r) => {
    const p = new URL(r.request().url()).pathname.replace(/^\/app\//, '');
    if (!p) return r.fulfill({ contentType: 'text/html; charset=utf-8', body: '<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><script type="module" src="app.js"></script></head><body></body></html>' });
    if (p === 'app.js') return r.fulfill({ contentType: 'text/javascript; charset=utf-8', body: js });
    return r.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
  });
  await page.goto(`${ORIGIN}/app/`);
  await page.waitForFunction(() => 'DEMO_ENTITIES' in window, undefined, { timeout: 45_000 });
  await page.evaluate(({ lights, tvs, mixed }) => {
    const at = { area_id: 'hall', area_name: 'אולם', floor_id: 'f1', floor_name: 'קומה 1' };
    const more = (n: number, domain: string, cls: string, name: string) => Array.from({ length: n }, (_, i) => ({ entity_id: `${domain}.hall_${i}`, name: `${name} ${i + 1}`, domain, class: cls, ...at }));
    (window as unknown as { DEMO_ENTITIES: unknown[] }).DEMO_ENTITIES.push(...more(lights, 'light', 'light', 'מנורה'), ...more(tvs, 'media_player', 'media', 'טלוויזיה'));
    if (mixed) (window as unknown as { DEMO_ENTITIES: unknown[] }).DEMO_ENTITIES.push(...more(1, 'switch', 'switch', 'שקע'), ...more(1, 'climate', 'climate', 'מזגן'), ...more(1, 'fan', 'fan', 'מאוורר'), ...more(1, 'cover', 'cover', 'תריס'),
      { ...more(1, 'lock', 'lock', 'מנעול')[0], area_id: null, area_name: null });
    document.body.append(Object.assign(document.createElement('schedule-editor'), { template: 'blank' }));
  }, { lights, tvs, mixed });
  const ed = page.locator('schedule-editor');
  await expect(ed.locator('[data-open-picker]')).toBeAttached();
  if (slots.length) await ed.evaluate((el, slots) => { const e = el as unknown as { draft: object }; e.draft = { ...e.draft, slots }; }, slots);
  return ed;
}

const tab = async (ed: Locator, size: (typeof SIZES)[number], id: 'board' | 'settings') => { if (size.name === 'phone') await ed.locator(`[data-phone-tab="${id}"]`).click(); };
async function pick(ed: Locator, size: (typeof SIZES)[number]): Promise<Locator> {
  await tab(ed, size, 'settings');
  await ed.locator('[data-open-picker]').click();
  const p = ed.locator('schedule-entity-picker');
  await expect(p.locator('[data-picker-item="light.hall_0"]')).toBeVisible();
  return p;
}
const hall = (p: Locator) => p.locator('[data-whole="hall"]');
const heard = (p: Locator) => hall(p).getByRole('checkbox').getAttribute('aria-checked');
const box = (p: Locator, id: string) => p.locator(`[data-picker-item="${id}"] input`);
const act = (service: string, entity_id: string, data: object = {}) => ({ service, entity_id, data });
const slot = (uid: string, start: string, ...actions: object[]) => ({ uid, start, stop: null, actions });
const HALL = ['light.hall_0', 'switch.hall_0', 'climate.hall_0', 'fan.hall_0', 'cover.hall_0'];
const marked = async (p: Locator) => { const out: string[] = []; for (const id of HALL) if (await box(p, id).isChecked()) out.push(id); return out; };
const left = (p: Locator, n: number) => p.locator('[data-whole-left]').filter({ hasText: `${n} התקנים לא נכללו. מסמנים אותם אחד אחד.` }).first();
const services = (ed: Locator) => ed.evaluate((el) => (el as unknown as { draft: { slots: { actions: { service: string; entity_id: string }[] }[] } }).draft.slots.map((s) => s.actions.map((a) => `${a.service} ${a.entity_id}`).sort()));
const TWO = '2 טלוויזיות ונגנים לא נכללים בתזמון.';
const ONE = 'טלוויזיה או נגן אחד לא נכלל בתזמון.';

for (const size of SIZES) {
  test.describe(size.name, () => {
    test('a room with televisions is not shown as full, and they are neither counted nor chosen', async ({ page }) => {
      const ed = await open(page, size, 2, 2);
      const p = await pick(ed, size);
      await expect(hall(p)).toContainText('0 מתוך 2');
      await expect(p.locator('[data-whole-out]').filter({ hasText: TWO })).toBeVisible();
      await hall(p).click();
      await expect(hall(p)).toContainText('2 מתוך 2');
      expect(await heard(p)).toBe('mixed');
      await expect(box(p, 'media_player.hall_0')).not.toBeChecked();
      await expect(p.locator('[data-picker-ok]')).toContainText('(2)');
      await settle(page);
      expect(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `idle-room-${size.name}.png`) });
      await hall(p).click();
      expect(await heard(p), 'a second press takes the room down').toBe('false');
      await hall(p).click();
      expect(await heard(p)).toBe('mixed');
      await p.locator('[data-picker-ok]').click();
      await expect(ed.locator('[data-devices] .ent')).toHaveText([/מנורה 1/, /מנורה 2/]);
      await expect(ed.locator('[data-not-included]')).toHaveCount(0);
    });

    test('one television that is chosen by itself: a line says that it is not included, until a slot is given an action for it', async ({ page }) => {
      const ed = await open(page, size, 1, 1);
      const p = await pick(ed, size);
      await box(p, 'light.hall_0').check();
      await box(p, 'media_player.hall_0').check();
      await expect(p.locator('[data-picker-ok]')).toContainText('(1)');
      await expect(p.locator('[data-picker-chosen] .chip')).toHaveCount(1);
      await expect(p.locator('[data-not-included]')).toHaveText(ONE);
      await p.locator('[data-picker-ok]').click();
      const devices = ed.locator('[data-devices]');
      await expect(devices.locator('.ent')).toHaveText([/מנורה 1/]);
      await expect(devices.locator('[data-not-included]')).toHaveText(ONE);
      if (SHOTS) { await devices.scrollIntoViewIfNeeded(); await page.screenshot({ path: path.join(SHOTS, `idle-editor-${size.name}.png`) }); }
      await tab(ed, size, 'board');
      await ed.locator('[data-add-slot]').click();
      await ed.locator('schedule-slot-panel [data-add-entity]').selectOption('media_player.hall_0');
      await tab(ed, size, 'settings');
      await expect(devices.locator('.ent'), 'an action by hand works as before').toHaveCount(2);
      await expect(devices.locator('[data-not-included]')).toHaveCount(0);
    });

    test('a scene is not marked with its room, and can be chosen by itself', async ({ page }) => {
      const ed = await open(page, size, 1, 0);
      const p = await pick(ed, size);
      await p.locator('[data-whole="living"]').click();
      for (const id of ['scene.evening', 'script.morning_routine', 'input_boolean.guest_mode', 'vacuum.robot']) await expect(box(p, id)).not.toBeChecked();
      await expect(p.locator('[data-picker-ok]')).toContainText('(1)');
      await box(p, 'scene.evening').check();
      await expect(p.locator('[data-picker-ok]')).toContainText('(2)');
      await p.locator('[data-picker-ok]').click();
      await expect(ed.locator('[data-devices] .ent')).toHaveCount(2);
    });

    test('the limit counts what a slot gets, also before there is one', async ({ page }) => {
      const ed = await open(page, size, 20, 3);
      const p = await pick(ed, size);
      await hall(p).click();
      for (const i of [0, 1, 2]) await box(p, `media_player.hall_${i}`).check();
      await expect(p.locator('[data-picker-ok]')).toContainText('(20)');
      await expect(p.locator('[data-over]')).toHaveCount(0);
      await box(p, 'light.lobby').check();
      await expect(p.locator('[data-over]')).toContainText('יהיו 21');
      await box(p, 'light.lobby').uncheck();
      await p.locator('[data-picker-ok]').click();
      await tab(ed, size, 'board');
      await ed.locator('[data-add-slot]').click();
      await expect(ed.locator('schedule-slot-panel .ent')).toHaveCount(20);
    });

    test('a slot that turns off: a press takes every kind that can be turned off, and leaves shutters', async ({ page }) => {
      const ed = await open(page, size, 1, 0, [slot('a', '23:00:00', act('light.turn_off', 'light.yard'))], true);
      const p = await pick(ed, size);
      await hall(p).click();
      expect(await marked(p)).toEqual(HALL.filter((id) => id !== 'cover.hall_0'));
      await expect(p.locator('h4:has([data-whole="hall"]) + p')).toHaveText('התקן אחד לא נכלל. מסמנים אותו בנפרד.');
      await p.locator('[data-picker-ok]').click();
      expect((await services(ed))[0]).toEqual(expect.arrayContaining(['climate.turn_off climate.hall_0', 'fan.turn_off fan.hall_0', 'switch.turn_off switch.hall_0']));
    });

    test('a slot that turns off and holds a shutter: a press closes the shutters too', async ({ page }) => {
      const ed = await open(page, size, 1, 0, [slot('a', '23:00:00', act('light.turn_off', 'light.yard'), act('cover.close_cover', 'cover.gym_shutter'))], true);
      const p = await pick(ed, size);
      await hall(p).click();
      expect(await marked(p)).toEqual(HALL);
      await p.locator('[data-picker-ok]').click();
      expect((await services(ed))[0]).toContain('cover.close_cover cover.hall_0');
    });

    for (const [what, first, then, id, service] of [
      ['air conditioners', { kind: 'climate', mode: 'cool', temp: 23 }, { kind: 'off' }, 'climate.hall_0', 'climate.set_temperature'],
      ['shutters', { kind: 'cover_pos', pos: 30 }, { kind: 'cover_pos', pos: 100 }, 'cover.hall_0', 'cover.set_cover_position'],
    ] as const) {
      test(`a template for ${what}: a press takes them, before the slot holds one`, async ({ page }) => {
        const ed = await open(page, size, 1, 0, [{ ...slot('a', '07:00:00'), intent: first }, { ...slot('b', '18:00:00'), intent: then }], true);
        const p = await pick(ed, size);
        await hall(p).click();
        expect(await marked(p)).toEqual([id]);
        await p.locator('[data-picker-ok]').click();
        expect((await services(ed))[0]).toContain(`${service} ${id}`);
      });
    }

    test('a device that no slot operates is said to be out of the schedule, also when it is chosen one by one', async ({ page }) => {
      const ed = await open(page, size, 1, 0, [slot('a', '18:00:00', act('light.turn_on', 'light.lobby'))]);
      const p = await pick(ed, size);
      await expect(p.locator('h4:has([data-whole="yard"]) + p[data-whole-out], h4:has([data-whole="yard"]) + p + p[data-whole-out]')).toHaveCount(1);
    });

    test('a device taken down in one slot does not come back when another slot is deleted', async ({ page }) => {
      const ed = await open(page, size, 1, 0, [slot('a', '18:00:00', act('light.turn_on', 'light.yard')), slot('b', '20:00:00', act('light.turn_on', 'light.yard'))]);
      const p = await pick(ed, size);
      await box(p, 'light.hall_0').check();
      await p.locator('[data-picker-ok]').click();
      const chosen = await ed.evaluate((el) => {
        const e = el as unknown as { chosen: string[]; draft: { slots: { actions: { entity_id: string }[] }[] }; onSlotChange(s: object): void; removeAt(i: number): void };
        const s = e.draft.slots[0];
        e.onSlotChange({ ...s, actions: s.actions.filter((a) => a.entity_id !== 'light.hall_0') });
        e.removeAt(1);
        const after = [...e.chosen];
        e.removeAt(0);
        return { after, last: e.chosen };
      });
      expect(chosen.after).not.toContain('light.hall_0');
      expect(chosen.last).toContain('light.yard');
    });

    test('a slot that sets a value: a press takes only the kinds that it holds', async ({ page }) => {
      const ed = await open(page, size, 1, 0, [slot('a', '18:00:00', act('light.turn_on', 'light.yard', { brightness: 102 }))], true);
      const p = await pick(ed, size);
      await expect(left(p, 4)).toBeVisible();
      await hall(p).click();
      expect(await marked(p)).toEqual(['light.hall_0']);
      await expect(hall(p).getByRole('checkbox')).toHaveAttribute('aria-checked', 'true');
      if (SHOTS) await page.waitForTimeout(400); // the box fades in
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `kinds-value-${size.name}.png`) });
    });

    test('an empty slot: a press takes only lights and switches, and another kind is chosen by itself', async ({ page }) => {
      const ed = await open(page, size, 1, 0, [slot('a', '18:00:00')], true);
      const p = await pick(ed, size);
      await expect(left(p, 3)).toBeVisible();
      await hall(p).click();
      expect(await marked(p)).toEqual(['light.hall_0', 'switch.hall_0']);
      await box(p, 'climate.hall_0').check();
      await p.locator('[data-picker-ok]').click();
      expect((await services(ed))[0]).toContain('climate.set_temperature climate.hall_0');
    });

    test('two slots: a press takes only what both of them take', async ({ page }) => {
      const ed = await open(page, size, 1, 0, [slot('a', '18:00:00', act('light.turn_on', 'light.yard')), slot('b', '23:00:00', act('light.turn_off', 'light.yard'))], true);
      const p = await pick(ed, size);
      await hall(p).click();
      expect(await marked(p)).toEqual(['light.hall_0']);
    });

    test('a slot that turns off a television first still turns off what joins it', async ({ page }) => {
      const ed = await open(page, size, 1, 0, [slot('b', '23:00:00', act('media_player.turn_off', 'media_player.lobby_speaker'), act('light.turn_off', 'light.yard'))], true);
      const p = await pick(ed, size);
      await box(p, 'climate.hall_0').check();
      await p.locator('[data-picker-ok]').click();
      expect((await services(ed))[0]).toContain('climate.turn_off climate.hall_0');
    });

    test('a device that was taken down in the panel of the slot is not chosen any more', async ({ page }) => {
      const ed = await open(page, size, 1, 0, [slot('a', '18:00:00', act('light.turn_on', 'light.yard'))]);
      let p = await pick(ed, size);
      await box(p, 'light.hall_0').check();
      await p.locator('[data-picker-ok]').click();
      await ed.evaluate((el) => {
        const e = el as unknown as { draft: { slots: { actions: { entity_id: string }[] }[] }; onSlotChange(s: object): void };
        const s = e.draft.slots[0];
        e.onSlotChange({ ...s, actions: s.actions.filter((a) => a.entity_id !== 'light.hall_0') });
      });
      await expect(ed.locator('[data-not-included]')).toHaveCount(0);
      p = await pick(ed, size);
      await expect(box(p, 'light.hall_0')).not.toBeChecked();
    });

    test('a device of the floor that has no room is explained too', async ({ page }) => {
      const ed = await open(page, size, 1, 0, [], true);
      const p = await pick(ed, size);
      const group = p.locator('h4', { hasText: 'ללא אזור' });
      await expect(group.locator('xpath=following-sibling::*[1]')).toHaveText('התקן אחד לא נכלל. מסמנים אותו בנפרד.');
    });

    test('a scene that is empty takes only lights and switches of a place, and then only the kinds that it holds', async ({ page }) => {
      await open(page, size, 1, 0);
      await page.evaluate(() => { document.body.replaceChildren(Object.assign(document.createElement('scene-editor'), { mode: 'create' })); });
      const ed = page.locator('scene-editor');
      const p = ed.locator('automation-entity-picker');
      const kinds = async () => [...new Set((await p.locator('[data-picker-item][aria-checked="true"]').evaluateAll((all) => all.map((x) => x.getAttribute('data-picker-item')!.split('.')[0]))))].sort();
      await ed.locator('[data-scene-add]').click();
      for (const h of await p.locator('h5.floor [data-whole]').all()) await h.click();
      const first = await kinds();
      expect(first).toContain('light');
      expect(first.filter((k) => k !== 'light' && k !== 'switch')).toEqual([]);
      for (const h of await p.locator('h5.floor [data-whole]').all()) await h.click();
      expect(await kinds()).toEqual([]);
      await p.locator('[data-picker-item^="climate."]').first().click();
      await p.locator('[data-picker-done]').click();
      await ed.locator('[data-scene-add]').click();
      for (const h of await p.locator('h5.floor [data-whole]').all()) if ((await h.getAttribute('aria-checked')) !== 'true') await h.click();
      expect(await kinds()).toEqual(['climate']);
    });

    test('a scene: the kinds are those marked now, while the picker stays open', async ({ page }) => {
      await open(page, size, 1, 0);
      await page.evaluate(() => { document.body.replaceChildren(Object.assign(document.createElement('scene-editor'), { mode: 'create' })); });
      const ed = page.locator('scene-editor');
      const p = ed.locator('automation-entity-picker');
      const kinds = async () => [...new Set((await p.locator('[data-picker-item][aria-checked="true"]').evaluateAll((all) => all.map((x) => x.getAttribute('data-picker-item')!.split('.')[0]))))].sort();
      const press = async () => { for (const h of await p.locator('h5.floor [data-whole]').all()) if ((await h.getAttribute('aria-checked')) !== 'true') await h.click(); };
      const ac = p.locator('[data-picker-item^="climate."]').first();
      await ed.locator('[data-scene-add]').click();
      await ac.click();
      await expect(ac).toHaveAttribute('aria-checked', 'true');
      await press();
      expect(await kinds()).toEqual(['climate']);
      for (const one of await p.locator('[data-picker-item][aria-checked="true"]').all().then((l) => Promise.all(l.map((x) => x.getAttribute('data-picker-item'))))) await p.locator(`[data-picker-item="${one}"]`).click();
      expect(await kinds()).toEqual([]);
      await press();
      expect((await kinds()).filter((k) => k !== 'light' && k !== 'switch')).toEqual([]);
      expect(await kinds()).toContain('light');
    });

    test('an action that cools: a press leaves a thermostat that only heats', async ({ page }) => {
      await open(page, size, 1, 0);
      await page.evaluate(() => { document.body.replaceChildren(Object.assign(document.createElement('automation-builder'), { mode: 'create' })); });
      const ed = page.locator('automation-builder');
      const p = ed.locator('automation-entity-picker');
      const item = (id: string) => p.locator(`[data-picker-item="${id}"]`);
      await ed.locator('[data-template="blank"]').click();
      await ed.locator('[data-add="action"]').click();
      await ed.locator('[data-type="device"]').click();
      await ed.locator('[data-entity-add]').click();
      await item('climate.salon').click();
      await p.locator('[data-picker-done]').click();
      await ed.locator('[data-fld="action"]').selectOption('climate.set_hvac_mode');
      await ed.locator('[data-fld="data.hvac_mode"]').selectOption('cool');
      await ed.locator('[data-entity-add]').click();
      for (const h of await p.locator('[data-whole]').all()) if ((await h.getAttribute('aria-checked')) !== 'true') await h.click();
      await expect(item('climate.salon')).toHaveAttribute('aria-checked', 'true');
      await expect(item('climate.bed')).toHaveAttribute('aria-checked', 'false');
      await expect(p.locator('[data-whole-left]').first()).toBeVisible();
    });

    test('an action of an automation that starts air conditioners takes a room only when it holds one', async ({ page }) => {
      await open(page, size, 1, 0);
      await page.evaluate(() => { document.body.replaceChildren(Object.assign(document.createElement('automation-builder'), { mode: 'create' })); });
      const ed = page.locator('automation-builder');
      const p = ed.locator('automation-entity-picker');
      await ed.locator('[data-template="blank"]').click();
      await ed.locator('[data-add="action"]').click();
      await ed.locator('[data-type="device"]').click();
      await ed.locator('[data-entity-add]').click();
      await p.locator('[data-picker-item^="climate."]').first().click();
      await expect(p.locator('[data-whole]').first()).toBeVisible();
      await p.locator('[data-picker-done]').click();
      await ed.locator('[data-entity-remove]').click();
      await ed.locator('[data-entity-add]').click();
      await expect(p.locator('[data-picker-item^="climate."]').first()).toBeVisible();
      await expect(p.locator('[data-whole]')).toHaveCount(0);
      await expect(p.locator('[data-whole-left]').first()).toBeVisible();
    });
  });
}
