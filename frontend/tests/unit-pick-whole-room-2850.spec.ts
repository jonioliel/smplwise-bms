import { expect, test, type Locator, type Page } from '@playwright/test';
import { build } from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { DraftSlot } from '../src/api/schedules';
import { groupByPlace, pressWhole, showsFloor, wholeMark } from '../src/screens/pick-whole';
import { tooMuch } from '../src/screens/schedule-edit-logic';

// PICK-WHOLE-ROOM-2850 (docs/changes/PICK-WHOLE-ROOM-2850.md): one press on the heading of a room or of a floor marks its devices, in the picker of a schedule and in
// the picker of an automation. The real components on a mocked page, in three sizes; every name is invented.
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem', actionTimeout: 10_000 });
test.setTimeout(90_000);

const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src');
const ORIGIN = 'http://arx.test';
const SIZES = [{ name: 'phone', width: 390, height: 844 }, { name: 'tablet', width: 1024, height: 768 }, { name: 'desktop', width: 1440, height: 900 }];

const ME = {
  user: { id: 'u-1', username: 'user1', display_name: 'משתמש 1', source: 'ingress' }, channel: 'local', remote: null, active: true, bindings: [], permissions_installation: ['schedule.manage'],
  permissions_any: ['schedule.manage'], has_access: true, permission_revision: 1, permissions_fingerprint: 'fp', permissions_changed: false, bootstrap_state: 'done', mode: 'full',
};

let code: Promise<string> | null = null;
const bundle = () => (code ??= build({
  stdin: { contents: "import './design/boot'; import * as S from './api/session'; import './screens/schedule-entity-picker'; import './screens/automation-entity-picker'; import './screens/schedule-editor'; import './screens/automation-editors'; Object.assign(window, { S });", resolveDir: SRC, loader: 'ts', sourcefile: 'app.ts' },
  bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022', tsconfig: path.join(SRC, '../tsconfig.json'), logLevel: 'error',
  loader: { '.glb': 'empty', '.png': 'empty', '.jpg': 'empty', '.svg': 'text', '.css': 'text', '.woff2': 'empty', '.hdr': 'empty', '.ktx2': 'empty', '.wasm': 'empty' },
  define: { 'import.meta.env.BASE_URL': '"/app/"', 'import.meta.env.DEV': 'false', __ARX_BUILD__: '"test"' },
}).then((r) => r.outputFiles[0].text));

interface Dev { id: string; name: string; floor?: string; room?: string; cls?: string; alone?: boolean; off?: boolean }
const D = (id: string, name: string, floor?: string, room?: string, more: Partial<Dev> = {}): Dev => ({ id, name, floor, room, ...more });
/** Two floors; "101" is the name of a room on each of them. */
const HOUSE: Dev[] = [
  D('light.a1', 'תאורה 1', 'קומה 1', '101'), D('light.a2', 'תאורה 2', 'קומה 1', '101'), D('climate.a3', 'מזגן', 'קומה 1', '101'),
  D('lock.a4', 'מנעול', 'קומה 1', '101', { cls: 'lock', alone: true }), D('switch.a5', 'מקרר', 'קומה 1', '101', { alone: true }), D('light.a6', 'תאורה תקולה', 'קומה 1', '101', { off: true }),
  D('light.b1', 'תאורת מסדרון', 'קומה 1', 'מסדרון'), D('light.c1', 'תאורה 1', 'קומה 2', '101'), D('light.c2', 'מנורת לילה', 'קומה 2', '101'), D('light.z1', 'תאורת חצר'),
];
const many = (n: number): Dev[] => Array.from({ length: n }, (_, i) => D(`light.m${i}`, `תאורה ${i}`, 'קומה 1', `חדר ${i % 5}`));
const SENSITIVE = ['lock', 'door', 'alarm', 'siren'];
const domain = (id: string) => id.split('.')[0];
const forSchedule = (d: Dev) => ({
  entity_id: d.id, name: d.name, domain: domain(d.id), class: d.cls ?? domain(d.id), sensitive: SENSITIVE.includes(d.cls ?? ''), one_by_one: !!d.alone, available: true, selectable: !d.off,
  reason: d.off ? { path: '', code: 'x', message: 'לא ניתן לתזמון' } : null, attributes: {}, actions: [],
  area_id: d.room ? `${d.floor}/${d.room}` : null, area_name: d.room ?? null, floor_id: d.floor ?? null, floor_name: d.floor ?? null,
});
const forAutomation = (d: Dev) => ({
  entity_id: d.id, name: d.name, domain: domain(d.id), class: d.cls ?? null, one_by_one: !!d.alone, state: null, missing: false, triggers: ['state'], actions: d.off ? [] : [`${domain(d.id)}.turn_off`],
  floor: d.floor ? { id: d.floor, name: d.floor } : null, area: d.room ? { id: `${d.floor}/${d.room}`, name: d.room } : null,
});

async function open(page: Page, size: (typeof SIZES)[number], devs: Dev[], truncated = false, demo = false) {
  const js = await bundle();
  await page.setViewportSize(size);
  await page.route(`${ORIGIN}/**`, async (r) => {
    const p = new URL(r.request().url()).pathname.replace(/^\/app\/(api\/v1\/)?/, '');
    if (!p) return r.fulfill({ contentType: 'text/html; charset=utf-8', body: '<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><script type="module" src="app.js"></script></head><body></body></html>' });
    if (p === 'app.js') return r.fulfill({ contentType: 'text/javascript; charset=utf-8', body: js });
    if (p === 'me') return r.fulfill({ contentType: 'application/json', body: JSON.stringify(ME) });
    if (p === 'schedules/catalog') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ entities: devs.map(forSchedule), truncated }) });
    return r.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
  });
  await page.goto(`${ORIGIN}/app/`);
  await page.waitForFunction(() => 'S' in window, undefined, { timeout: 45_000 });
  if (!demo) await page.evaluate(() => (window as unknown as { S: { loadSession(): Promise<unknown> } }).S.loadSession()); // without a session the clients answer from their demo data
}

type Got = Window & { got: string[] };

async function schedule(page: Page, selected: string[] = [], over = 0): Promise<Locator> {
  await page.evaluate(({ selected, over }) => {
    const el = document.createElement('schedule-entity-picker') as unknown as HTMLElement & { open: boolean; selected: string[]; problem?: (ids: string[]) => string };
    el.selected = selected;
    if (over) el.problem = (ids) => (ids.length > over ? `יותר מ־${over}` : '');
    el.addEventListener('confirm', (e) => ((window as unknown as Got).got = (e as CustomEvent<{ ids: string[] }>).detail.ids));
    document.body.append(el);
    el.open = true;
  }, { selected, over });
  const p = page.locator('schedule-entity-picker');
  await expect(p.locator('[data-picker-item]').first()).toBeVisible();
  return p;
}

async function automation(page: Page, devs: Dev[], o: { selected?: string[]; whole?: boolean; over?: string; kind?: string } = {}): Promise<Locator> {
  await page.evaluate(({ entities, o }) => {
    interface P extends HTMLElement { env: unknown; filter: unknown; selected: string[]; whole: unknown; over: string }
    const el = document.createElement('automation-entity-picker') as P;
    el.style.cssText = 'position:fixed;inset:8px;max-block-size:calc(100% - 16px);z-index:5';
    el.env = { catalog: { entities, floors: [], areas: [] }, scope: { floors: null, areas: null }, scoped: false };
    el.filter = { purpose: 'target', controllable: true };
    el.selected = o.selected ?? [];
    if (o.whole !== false) el.whole = { fits: (e: { domain: string }) => !o.kind || e.domain === o.kind, note: o.kind ? () => 'רק תאורה' : undefined };
    el.over = o.over ?? '';
    el.addEventListener('picker-change', (e) => ((window as unknown as Got).got = (e as CustomEvent<{ ids: string[] }>).detail.ids));
    document.body.append(el);
  }, { entities: devs.map(forAutomation), o });
  const p = page.locator('automation-entity-picker');
  await expect(p.locator('[data-picker-item]').first()).toBeVisible();
  return p;
}

const R101 = 'קומה 1/101';
const R201 = 'קומה 2/101';
const whole = (p: Locator, id: string) => p.locator(`[data-whole="${id}"]`);
/** What a reader hears of the box of a heading: 'true', 'mixed' or 'false'. */
const heard = (p: Locator, id: string) => whole(p, id).getByRole('checkbox').getAttribute('aria-checked');
const chosen = async (p: Locator) => (await p.locator('[data-picker-item]').evaluateAll((all) => all
  .filter((x) => x.getAttribute('aria-checked') === 'true' || !!x.querySelector<HTMLInputElement>('input')?.checked).map((x) => x.getAttribute('data-picker-item') ?? ''))).sort();

test.describe('the rules', () => {
  const act = (id: string) => ({ service: 'light.turn_off', entity_id: id, data: {} });
  const slot = (...ids: string[]): DraftSlot => ({ start: '07:00:00', stop: null, actions: ids.map(act) });
  const ids = (n: number, from = 0) => Array.from({ length: n }, (_, i) => `light.x${from + i}`);

  test('a schedule: 20 actions in one slot, 50 devices in all', () => {
    expect(tooMuch([slot(...ids(20))], ids(20))).toBe('');
    expect(tooMuch([slot(...ids(3)), slot(...ids(21))], ids(21))).toContain('יהיו 21');
    expect(tooMuch([], ids(20)), 'nothing is drawn yet: the first slot takes every device').toBe('');
    expect(tooMuch([], ids(25))).toContain('יהיו 25');
    expect(tooMuch([slot(...ids(17)), slot(...ids(17, 17)), slot(...ids(16, 34))], ids(50))).toBe('');
    expect(tooMuch([slot(...ids(17)), slot(...ids(17, 17)), slot(...ids(17, 34))], ids(51))).toContain('נבחרו 51');
  });

  test('a mark counts what one press can take; a press keeps the rest', () => {
    const list = ['a', 'b', 'lock', 'off'].map((entity_id) => ({ entity_id }));
    const m = (...picked: string[]) => wholeMark(list, new Set(picked), (e) => e.entity_id !== 'off', (e) => e.entity_id === 'lock');
    expect(m('a', 'other')).toEqual({ ids: ['a', 'b'], on: 1, left: 1, out: [] });
    expect(m('lock').left).toBe(0);
    expect(pressWhole(['a', 'other'], m('a'))).toEqual(['a', 'other', 'b']);
    expect(pressWhole(['a', 'other', 'lock', 'b'], m('a', 'b'))).toEqual(['other', 'lock']);
  });

  test('floors and rooms: by id, in the order of their numbers, the ones without a place last', () => {
    const p = (floor: string | null, room: string | null) => ({ floor: floor ? { id: floor, name: floor } : null, room: room ? { id: `${floor}/${room}`, name: room } : null });
    const g = groupByPlace([p(null, null), p('קומה 10', '1'), p('קומה 2', '12'), p('קומה 2', '3'), p('קומה 2', null)], (x) => x);
    expect(g.map((f) => [f.floor?.name ?? null, f.rooms.map((r) => r.room?.name ?? null)])).toEqual([['קומה 2', ['3', '12', null]], ['קומה 10', ['1']], [null, [null]]]);
    expect([showsFloor(1, 1), showsFloor(1, 2), showsFloor(2, 1)]).toEqual([false, true, true]);
  });
});

for (const size of SIZES) {
  test.describe(size.name, () => {
    test('schedule: a press on a room marks its devices, a second press takes them down', async ({ page }) => {
      await open(page, size, HOUSE);
      const p = await schedule(page);
      expect(await heard(p, R101)).toBe('false');
      await expect(whole(p, R101)).toContainText('0 מתוך 3');
      await whole(p, R101).click();
      expect(await chosen(p)).toEqual(['climate.a3', 'light.a1', 'light.a2']);
      expect(await heard(p, R101)).toBe('true');
      expect(await heard(p, R201), 'a room of the same name on another floor').toBe('false');
      await whole(p, R101).click();
      expect(await chosen(p)).toEqual([]);
    });

    test('schedule: a room that is marked in part looks so, and a press completes it', async ({ page }) => {
      await open(page, size, HOUSE);
      const p = await schedule(page, ['light.a1']);
      expect(await heard(p, R101)).toBe('mixed');
      expect(await heard(p, 'קומה 1')).toBe('mixed');
      await expect(whole(p, R101)).toContainText('1 מתוך 3');
      await whole(p, R101).click();
      expect(await heard(p, R101)).toBe('true');
      expect(await heard(p, 'קומה 1'), 'the other room of the floor is not marked').toBe('mixed');
    });

    test('schedule: a press on a floor marks its rooms and says what it did not take', async ({ page }) => {
      await open(page, size, HOUSE);
      const p = await schedule(page);
      await expect(p.locator('[data-whole-left]')).toHaveText(['2 התקנים לא נכללו. מסמנים אותם אחד אחד.']);
      await expect(p.locator('[data-fixed-list]')).toHaveCount(0);
      await whole(p, 'קומה 1').click();
      expect(await chosen(p)).toEqual(['climate.a3', 'light.a1', 'light.a2', 'light.b1']);
      await expect(p.locator('[data-fixed-list]')).toContainText('התקן חדש לא יצטרף לבד');
      await p.locator('[data-picker-ok]').click();
      expect((await page.evaluate(() => (window as unknown as Got).got)).sort()).toEqual(['climate.a3', 'light.a1', 'light.a2', 'light.b1']);
    });

    test('schedule: what was marked by hand stays when the room is taken down', async ({ page }) => {
      await open(page, size, HOUSE);
      const p = await schedule(page);
      await p.locator('[data-picker-item="lock.a4"] input').check();
      await expect(p.locator('[data-whole-left]')).toHaveText(['התקן אחד לא נכלל. מסמנים אותו בנפרד.']);
      await whole(p, R101).click();
      await whole(p, R101).click();
      expect(await chosen(p)).toEqual(['lock.a4']);
    });

    test('schedule: with a search on, the press takes only what is shown', async ({ page }) => {
      await open(page, size, HOUSE);
      const p = await schedule(page);
      await p.locator('[data-picker-search]').fill('תאורה 1');
      await expect(whole(p, R101)).toContainText('0 מתוך 1');
      await whole(p, R101).click();
      await p.locator('[data-picker-search]').fill('');
      expect(await chosen(p)).toEqual(['light.a1']);
      expect(await heard(p, R101)).toBe('mixed');
    });

    test('schedule: by type there is no box in the headings', async ({ page }) => {
      await open(page, size, HOUSE);
      const p = await schedule(page);
      await p.locator('[data-picker-by-class]').click();
      await expect(p.locator('[data-whole]')).toHaveCount(0);
      await expect(p.locator('[data-picker-item="light.a1"]')).toBeVisible();
    });

    test('schedule: more than fits is said before the confirmation', async ({ page }) => {
      await open(page, size, many(25));
      const p = await schedule(page, [], 20);
      await whole(p, 'קומה 1').click();
      await expect(p.locator('[data-over]')).toHaveText('יותר מ־20');
      await expect(p.locator('[data-picker-ok]')).toHaveAttribute('disabled', '');
      await whole(p, 'קומה 1/חדר 0').click();
      await whole(p, 'קומה 1/חדר 1').click();
      await expect(p.locator('[data-over]')).toHaveCount(0);
      await expect(p.locator('[data-picker-ok]')).not.toHaveAttribute('disabled', '');
    });

    test('schedule: a list that was cut says that the press takes only what is in it', async ({ page }) => {
      await open(page, size, HOUSE, true);
      await expect((await schedule(page)).locator('[data-cut]')).toBeVisible();
    });

    test('automation: a press on a room and on a floor, in part and back', async ({ page }) => {
      await open(page, size, HOUSE);
      const p = await automation(page, HOUSE);
      await whole(p, R101).click();
      expect(await chosen(p)).toEqual(['climate.a3', 'light.a1', 'light.a2']);
      expect(await page.evaluate(() => (window as unknown as Got).got.length)).toBe(3);
      expect(await whole(p, R101).getAttribute('aria-checked')).toBe('true');
      expect(await whole(p, 'קומה 1').getAttribute('aria-checked')).toBe('mixed');
      await expect(p.locator('[data-whole-left]')).toHaveText(['2 התקנים לא נכללו. מסמנים אותם אחד אחד.']);
      await whole(p, 'קומה 1').click();
      expect(await whole(p, 'קומה 1').getAttribute('aria-checked')).toBe('true');
      await whole(p, 'קומה 1').click();
      expect(await chosen(p)).toEqual([]);
    });

    test('automation: an action takes the devices of its own kind only, and says so', async ({ page }) => {
      await open(page, size, HOUSE);
      const p = await automation(page, HOUSE, { kind: 'light' });
      await expect(p.locator('[data-kind]')).toHaveText('רק תאורה');
      await expect(whole(p, R101)).toContainText('0 מתוך 2');
      await whole(p, R101).click();
      expect(await chosen(p)).toEqual(['light.a1', 'light.a2']);
    });

    test('automation: more than fits is said in the picker; a trigger has no boxes in its headings', async ({ page }) => {
      await open(page, size, HOUSE);
      const p = await automation(page, HOUSE, { over: 'יותר מ־50' });
      await expect(p.locator('[data-over]')).toHaveText('יותר מ־50');
      await p.evaluate((el) => el.remove());
      await expect((await automation(page, HOUSE, { whole: false })).locator('[data-whole]')).toHaveCount(0);
    });

    test('the headings are easy to press, and nothing goes out sideways', async ({ page }) => {
      await open(page, size, [...HOUSE, D('light.long', 'תאורה', 'קומת המשרדים של האגף הצפוני החדש', 'חדר ישיבות גדול עם שם ארוך במיוחד ליד המעלית הדרומית')]);
      for (const p of [await schedule(page), await automation(page, HOUSE)]) {
        for (const h of await p.locator('[data-whole]').all()) {
          const b = (await h.boundingBox())!;
          expect(b.height + 0.01, 'a phone of 2.625 pixels per point gives 43.99998 for 44').toBeGreaterThanOrEqual(size.name === 'phone' ? 44 : 32);
          expect(b.x).toBeGreaterThanOrEqual(0);
          expect(b.x + b.width).toBeLessThanOrEqual(size.width);
          expect(await h.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
        }
        await p.evaluate((el) => el.remove());
      }
    });

    test('in the editor of a schedule: the lights and switches of two floors join it at once', async ({ page }) => {
      await open(page, size, HOUSE, false, true);
      await page.evaluate(() => document.body.append(Object.assign(document.createElement('schedule-editor'), { template: 'blank' })));
      if (size.name === 'phone') await page.locator('schedule-editor [data-phone-tab="settings"]').click();
      await page.locator('schedule-editor [data-open-picker]').click();
      const p = page.locator('schedule-editor schedule-entity-picker');
      await whole(p, 'f0').click();
      await whole(p, 'f1').click();
      await expect(p.locator('[data-picker-ok]')).toContainText('(6)');
      await p.locator('[data-picker-ok]').click();
      await expect(page.locator('schedule-editor [data-devices] .ent')).toHaveCount(6);
    });

    test('in the editor of an automation: a floor gives an action the devices of its kind', async ({ page }) => {
      await open(page, size, HOUSE, false, true);
      await page.evaluate(() => document.body.append(Object.assign(document.createElement('automation-builder'), { mode: 'create' })));
      const ed = page.locator('automation-builder');
      await ed.locator('[data-template="blank"]').click();
      await ed.locator('[data-add="action"]').click();
      await ed.locator('[data-type="device"]').click();
      await ed.locator('[data-entity-add]').click();
      const p = ed.locator('automation-entity-picker');
      await expect(p.locator('[data-kind]')).toContainText('תאורה');
      await p.locator('[data-whole]').first().click();
      await p.locator('[data-picker-done]').click();
      const ids = await ed.locator('[data-entity-chips] [data-entity]').evaluateAll((all) => all.map((x) => x.getAttribute('data-entity') ?? ''));
      expect(ids.length).toBeGreaterThan(1);
      expect(ids.filter((id) => !id.startsWith('light.'))).toEqual([]);
    });
  });
}
