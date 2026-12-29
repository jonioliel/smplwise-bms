import { expect, test, type Locator, type Page } from '@playwright/test';
import { build } from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// PICK-WHOLE-ROOM-2850 (docs/changes/PICK-WHOLE-ROOM-2850.md): a device that the slots of a schedule do nothing with is not counted and not listed as chosen, one line
// says so, and the limit counts what a slot really gets. The real editor and picker on the demo data, with one more room; every name is invented.
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem', actionTimeout: 10_000 });
test.setTimeout(90_000);

const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src');
const ORIGIN = 'http://arx.test';
const SHOTS = process.env.SW_SHOTS || '';
const SIZES = [{ name: 'phone', width: 390, height: 844 }, { name: 'desktop', width: 1440, height: 900 }];

let code: Promise<string> | null = null;
const bundle = () => (code ??= build({
  stdin: { contents: "import './design/boot'; import { DEMO_ENTITIES } from './api/schedules-mock'; import './screens/schedule-editor'; Object.assign(window, { DEMO_ENTITIES });", resolveDir: SRC, loader: 'ts', sourcefile: 'app.ts' },
  bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022', tsconfig: path.join(SRC, '../tsconfig.json'), logLevel: 'error',
  loader: { '.glb': 'empty', '.png': 'empty', '.jpg': 'empty', '.svg': 'text', '.css': 'text', '.woff2': 'empty', '.hdr': 'empty', '.ktx2': 'empty', '.wasm': 'empty' },
  define: { 'import.meta.env.BASE_URL': '"/app/"', 'import.meta.env.DEV': 'false', __ARX_BUILD__: '"test"' },
}).then((r) => r.outputFiles[0].text));

/** A new schedule without a slot, and a room "אולם" with so many lights and televisions. */
async function open(page: Page, size: (typeof SIZES)[number], lights: number, tvs: number): Promise<Locator> {
  const js = await bundle();
  await page.setViewportSize(size);
  await page.route(`${ORIGIN}/**`, async (r) => {
    const p = new URL(r.request().url()).pathname.replace(/^\/app\//, '');
    if (!p) return r.fulfill({ contentType: 'text/html; charset=utf-8', body: '<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><script type="module" src="app.js"></script></head><body></body></html>' });
    if (p === 'app.js') return r.fulfill({ contentType: 'text/javascript; charset=utf-8', body: js });
    return r.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
  });
  await page.goto(`${ORIGIN}/app/`);
  await page.waitForFunction(() => 'DEMO_ENTITIES' in window, undefined, { timeout: 45_000 });
  await page.evaluate(({ lights, tvs }) => {
    const at = { area_id: 'hall', area_name: 'אולם', floor_id: 'f1', floor_name: 'קומה 1' };
    const more = (n: number, domain: string, cls: string, name: string) => Array.from({ length: n }, (_, i) => ({ entity_id: `${domain}.hall_${i}`, name: `${name} ${i + 1}`, domain, class: cls, ...at }));
    (window as unknown as { DEMO_ENTITIES: unknown[] }).DEMO_ENTITIES.push(...more(lights, 'light', 'light', 'מנורה'), ...more(tvs, 'media_player', 'media', 'טלוויזיה'));
    document.body.append(Object.assign(document.createElement('schedule-editor'), { template: 'blank' }));
  }, { lights, tvs });
  const ed = page.locator('schedule-editor');
  await expect(ed.locator('[data-open-picker]')).toBeAttached();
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
      await expect(p.locator('[data-picker-ok]')).toContainText('(3)');
      await box(p, 'scene.evening').check();
      await expect(p.locator('[data-picker-ok]')).toContainText('(4)');
      await p.locator('[data-picker-ok]').click();
      await expect(ed.locator('[data-devices] .ent')).toHaveCount(4);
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
  });
}
