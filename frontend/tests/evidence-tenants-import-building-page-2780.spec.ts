import { test, expect, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installGeneratorMock, url } from './generator-mocks';
import { settle } from './helpers/settle';
import { named, unitTypes } from './helpers/unit-types';
import { sizeTold, watchPainted } from './helpers/window-size';

// SCREEN-FIXES-2780: the building's picture of the tenants file import pages by the height it has, like the structure editor's
// (TENANTS-STRUCTURE-BUILDING-PAGE-BY-HEIGHT-2760, docs/changes/TENANTS-STRUCTURE-BUILDING-PAGE-BY-HEIGHT-2760.md). It paged by a fixed
// count of ten: a building of 40 floors scrolled the shell (1280x600: 28 px, 360x640: 210 px). On the REAL build against a mocked API,
// Hebrew and English, buildings of 3 and 40 floors and of 40 with long names, before a file is chosen and with a file read (a new floor
// on the roof, new units, rows with errors): nothing scrolls on any of the three panels, every floor is on exactly one page, the page
// keys do not move, and a page key keeps the focus. The other two panels fit the same way: side by side the panels are as tall as the
// tallest of them, so the picture fits only when they do. The owner's rule: a control screen never scrolls, either way. Invented data only.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-tenants-import-building-page-2780.spec.ts --workers=1
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, '../test-results/tenants-import-building-page-2780');
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(named(body)) }); // UNIT-TYPES-2780: every unit carries its type and name
const NOW = '2027-03-01T08:00:00Z';
const MANAGER = ['tenants.view', 'tenants.manage', 'tenants.structure', 'tenants.configure', 'notices.view'];
type Lang = 'he' | 'en';
type Size = { width: number; height: number };
interface Data { n: number; long: boolean }

/** Each size on the project whose device it is (the phone project emulates a touch phone). */
const SIZES: Record<string, Size[]> = {
  mobile: [{ width: 390, height: 844 }, { width: 360, height: 640 }],
  tablet: [{ width: 768, height: 1024 }, { width: 1024, height: 768 }],
  desktop: [{ width: 1280, height: 600 }, { width: 1280, height: 720 }, { width: 1440, height: 900 }],
};
/** The window turned lower: from, to. */
const LOWER: Record<string, [Size, Size]> = {
  mobile: [{ width: 390, height: 844 }, { width: 360, height: 640 }],
  tablet: [{ width: 768, height: 1024 }, { width: 768, height: 640 }],
  desktop: [{ width: 1440, height: 900 }, { width: 1280, height: 600 }],
};
const BUILDINGS: (Data & { name: string })[] = [{ n: 3, long: false, name: '3' }, { n: 40, long: false, name: '40' }, { n: 40, long: true, name: '40-long' }];
const FITS = { pageX: 0, pageY: 0, shellX: 0, shellY: 0 };
const sizeName = (s: Size) => `${s.width}x${s.height}`;
const nameOf = (d: Data) => (d.long ? 'מגדלי הדקל והארז, הבניין הצפוני שליד הפארק' : 'בניין הדקל');

/** `n` floors from the ground up: the ground floor parks cars (24 spaces under a tall building), shops on the first two of a tall one. */
function editor(d: Data) {
  const tall = d.n > 10;
  const floors = Array.from({ length: d.n }, (_, level) => {
    const [kind, count] = level === 0 ? (['parking', tall ? 24 : 3] as const) : tall && level <= 2 ? (['shop', 8] as const) : (['apartment', 4] as const);
    const id = `f${level}`;
    return { id, name: level === 0 ? 'קרקע' : d.long && level % 3 === 0 ? `קומת מגורים ומשרדים משותפת ${level}` : `קומה ${level}`, level, cards: 1, removable: false,
      units: Array.from({ length: count }, (_u, i) => ({ id: `u${level}-${i}`, label: d.long && i === 1 ? `דירת הגן של האגף המזרחי ${level}${i + 1}` : `${level}${i + 1}`, kind,
        cards: i ? 0 : 1, revision: 1, floor_id: id, entrance: '', sort_order: 0, state: i ? 'empty' : 'occupied', area_centi: null })) };
  });
  return { building_id: 'b1', building_name: nameOf(d), site_kind: 'residential', revision: 'r1', can_edit: true, can_manage: true, units: 4 * d.n, cards: d.n, floors,
    limits: { per_floor: 60, add_floors: 100, level_min: -10, level_max: 200, label_max: 40, import_bytes: 983040, import_rows: 5000 } };
}

/** The file as the server reads it: a new floor on the roof with two units, a new unit on every fifth floor, two rows with errors. */
function preview(d: Data) {
  const top = d.n;
  const more = Array.from({ length: d.n }, (_, i) => i).filter((l) => l > 0 && l % 5 === 0);
  const person = (row: number, floor: number, unit: string, over: Record<string, unknown> = {}) => ({ row, floor: String(floor), unit, name: d.long ? 'משפחת אברהמוביץ־לדוגמה ובניה' : 'נועה לדוגמה',
    phone_masked: '••••••41', role: 'owner', action: 'create', creates: ['unit', 'card'], errors: [], warnings: [], ...over });
  const rows = [
    person(2, top, `${top}1`, { creates: ['floor', 'unit', 'card'], depends_on: [{ unit: `${top}2`, row: 3 }] }), person(3, top, `${top}2`),
    ...more.map((l, i) => person(4 + i, l, `${l}9`)),
    person(40, 0, '7', { floor: 'abc', phone_masked: null, role: null, action: 'error', creates: [], errors: ['floor_invalid'] }),
    person(41, 2, '3', { phone_masked: null, role: null, action: 'error', creates: [], errors: ['unit_other_floor'] }),
    person(42, 1, '11', { action: 'update', creates: [] }), person(43, 1, '12', { action: 'unchanged', creates: [] }),
  ];
  return {
    plan_id: 'imp-1', expires_in: 1800, building_id: 'b1', file: { kind: 'csv', rows: rows.length, sheet: null },
    columns: [{ index: 0, header: 'קומה', field: 'floor' }, { index: 1, header: 'דירה', field: 'unit' }, { index: 2, header: 'שם', field: 'name' }, { index: 3, header: 'טלפון', field: 'phone' },
      { index: 4, header: 'הערה', field: null }],
    totals: { rows: rows.length, floors_new: 1, units_new: 2 + more.length, cards_new: 2 + more.length, cards_updated: 1, unchanged: 1, errors: 2, warnings: 0 },
    needs: { structure: true, manage: true }, can_apply: true, floors_new: [{ level: top, name: `קומה ${top}` }],
    units_new: [{ level: top, label: `${top}1`, kind: 'apartment' }, { level: top, label: `${top}2`, kind: 'apartment' }, ...more.map((l) => ({ level: l, label: `${l}9`, kind: 'apartment' }))],
    rows, rows_shown: rows.length,
  };
}

async function install(page: Page, lang: Lang, data: Data) {
  await page.clock.setFixedTime(new Date(NOW));
  await installGeneratorMock(page, { perms: MANAGER, count: 0, modules: { tickets: false, notices: true, tenants: true, tenants_kind: 'residential' } as unknown as { tickets: boolean } });
  if (lang === 'en') {
    await page.addInitScript(() => { try { localStorage.setItem('sw.ui.lang', 'en'); } catch { /* about:blank has no storage */ } });
    await page.route('**/api/v1/me/prefs', (r) => json(r, { prefs: { 'ui.lang': 'en' }, stored: ['ui.lang'], updated_at: null }));
  }
  await page.route('**/api/v1/notices**', (route) => json(route, { notices: [], can: { view: true, manage: false, manage_all: false, push: false, boards: false, configure: false }, now: NOW,
    defaults: { default_days: 7, default_severity: 'info', push_default: 'by_severity' } }));
  await page.route('**/api/v1/tenants/**', (route) => {
    const p = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    if (p === 'tenants/summary') {
      return json(route, { kind: 'residential', buildings: [{ id: 'b1', name: nameOf(data), site_id: 's1', site_name: 'אתר לדוגמה', kind: 'residential', floors: data.n, units: 4 * data.n, cards: data.n,
        committee: false, can_manage: true, sees_phones: false }],
      can: { view: true, manage: true, structure: true, phones: false, file: false, file_export: false, reveal: false, messages_send: false, messages_urgent: false, receipts: false, inbox: false,
        inbox_committee: false, payments_view: false, payments_manage: false, committee: false, configure: true } });
    }
    if (p === 'tenants/buildings/b1/structure/editor') return json(route, editor(data));
    if (p === 'tenants/unit-types') return json(route, unitTypes());
    if (p === 'tenants/import/preview') return json(route, preview(data));
    return json(route, { code: 'not_found', user_message: 'x', retryable: false, correlation_id: 'm', details: {} }, 404);
  });
}

const importer = (page: Page) => page.locator('sw-app tenants-index tenants-structure tenants-import');
const down = (page: Page) => importer(page).locator('[data-floors-down]');
const up = (page: Page) => importer(page).locator('[data-floors-up]');

/** The import as drawn once the browser has told it its size and its layout has stood still for six frames: what overflows, the picture's page, the height kept for its floors,
 * where its page keys are, and what holds the focus. */
async function read(page: Page) {
  await sizeTold(page);
  await settle(page);
  return importer(page).evaluate(async (host) => {
    const doc = document.scrollingElement as HTMLElement;
    const main = document.querySelector('sw-app')?.shadowRoot?.querySelector('main') as HTMLElement;
    const root = host.shadowRoot!;
    const now = () => {
      const pic = root.querySelector('tenants-structure-picture')?.shadowRoot;
      const seen = (e: Element | null | undefined) => (e && e.getClientRects().length ? e.getBoundingClientRect() : null);
      const h = (e: Element | null | undefined) => Math.round(seen(e)?.height ?? -1);
      const keys = [...(pic?.querySelectorAll('[data-floors-pager] button') ?? [])].map(seen);
      return {
        overflow: { pageX: doc.scrollWidth - doc.clientWidth, pageY: doc.scrollHeight - doc.clientHeight, shellX: main.scrollWidth - main.clientWidth, shellY: main.scrollHeight - main.clientHeight },
        panels: Object.fromEntries([...root.querySelectorAll<HTMLElement>('.cols > [data-step]')].map((p) => [p.dataset.step, h(p)])),
        floors: [...(pic?.querySelectorAll<HTMLElement>('.fl') ?? [])].filter(seen).map((e) => Number(e.dataset.level)),
        kept: h(pic?.querySelector('[data-floors]')),
        keyTop: Math.round(keys[0]?.top ?? -1), keyHeights: keys.map((r) => Math.round(r?.height ?? -1)),
        focus: pic?.activeElement ? (pic.activeElement.getAttributeNames().find((n) => n.startsWith('data-')) ?? pic.activeElement.className) : 'none',
      };
    };
    let last = '';
    let same = 0;
    let value = now();
    for (let i = 0; i < 120 && same < 6; i++) {
      await new Promise<void>((r) => requestAnimationFrame(() => r()));
      value = now();
      const s = JSON.stringify(value);
      same = s === last ? same + 1 : 0;
      last = s;
    }
    return { ...value, still: same >= 6 };
  });
}

async function open(page: Page) {
  await page.goto('about:blank');
  await page.goto(url('/tenants/structure'));
  const s = page.locator('sw-app tenants-index tenants-structure');
  await expect(s.locator('[data-structure-building]')).toBeAttached({ timeout: 30_000 });
  await s.locator('[data-structure-mode] [data-mode="import"]').click();
  await expect(importer(page).locator('[data-import-view]')).toBeAttached();
}
const readFile = async (page: Page) => {
  await importer(page).locator('input[data-import-input]').setInputFiles({ name: 'דיירים.csv', mimeType: 'text/csv', buffer: Buffer.from('קומה,דירה\n', 'utf8') });
  await expect(importer(page).locator('[data-will]').first()).toBeAttached();
};
/** The panel, chosen with the steps where the panels stand one at a time; side by side it is on screen already. */
async function step(page: Page, name: 'file' | 'building' | 'will') {
  await read(page);
  const key = importer(page).locator(`[data-import-steps] [data-step-key="${name}"]`);
  if (await key.isVisible()) await key.click();
  await expect(importer(page).locator(`.cols > [data-step="${name}"]`)).toBeVisible();
}

/** The picture's pages from the roof down, each checked: nothing scrolls, the height kept and the page keys stay; the floors by level. */
async function pages(page: Page, key: string, mobile: boolean): Promise<number[][]> {
  const first = await read(page);
  fs.writeFileSync(path.join(OUT, `measure-${key}.json`), JSON.stringify(first));
  expect.soft(first.still, `${key}: the layout holds still once measured`).toBe(true);
  expect.soft(first.overflow, `${key}: nothing scrolls`).toEqual(FITS);
  for (const k of first.keyHeights) expect.soft(k, `${key}: a page key's height`).toBeGreaterThanOrEqual(mobile ? 36 : 26);
  const all = [first.floors];
  while (all.length < 45 && (await down(page).count()) && (await down(page).isEnabled())) {
    await down(page).click();
    const next = await read(page);
    expect.soft(next.overflow, `${key} page ${all.length + 1}: nothing scrolls`).toEqual(FITS);
    expect.soft(next.kept, `${key} page ${all.length + 1}: the floors keep their height`).toBe(first.kept);
    expect.soft(next.keyTop, `${key} page ${all.length + 1}: the page keys do not move`).toBe(first.keyTop);
    all.push(next.floors);
  }
  return all;
}

/** With a file read: every row of it is on exactly one page of its panel, and the summary's counts and both its keys are on the screen. */
async function rowsAndSave(page: Page, key: string, data: Data) {
  const imp = importer(page);
  await step(page, 'file');
  const seen: string[] = [];
  const next = imp.locator('[data-import-pager] sw-button').last();
  for (let i = 0; i < 20; i++) {
    const m = await read(page);
    expect.soft(m.overflow, `${key} the file's rows, page ${i + 1}: nothing scrolls`).toEqual(FITS);
    seen.push(...(await imp.locator('[data-import-row]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.importRow ?? ''))));
    if (!(await next.count()) || (await next.getAttribute('disabled')) !== null) break;
    await next.click();
  }
  expect.soft(seen, `${key}: every row of the file is on one page`).toEqual(preview(data).rows.map((r) => String(r.row)));
  await step(page, 'will');
  await settle(page);
  await expect.soft(imp.locator('[data-will]'), `${key}: every count of the summary`).toHaveCount(6);
  for (const sel of ['[data-will="errors"]', '[data-import-save]', '[data-import-errors]']) await expect.soft(imp.locator(sel), `${key} ${sel}: on the screen, whole`).toBeInViewport({ ratio: 0.99 });
  const cut = await imp.locator('[data-will] .tx b').evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent));
  expect.soft(cut, `${key}: every count's name is whole`).toEqual([]);
}

test.describe('SCREEN-FIXES-2780 the file import: the building picture pages by the height it has', () => {
  test.describe.configure({ mode: 'parallel' });
  test.beforeAll(() => fs.mkdirSync(OUT, { recursive: true }));

  for (const lang of ['he', 'en'] as const) {
    for (const [project, sizes] of Object.entries(SIZES)) {
      for (const size of sizes) {
        test(`${lang} ${sizeName(size)}: buildings of 3 and 40 floors never scroll, before a file and with one read`, async ({ page }, info) => {
          test.skip(info.project.name !== project, `the ${project} project's size`);
          test.setTimeout(150_000);
          const mobile = project === 'mobile';
          const data: Data = { n: 3, long: false };
          await page.setViewportSize(size);
          await install(page, lang, data);
          for (const b of BUILDINGS) {
            Object.assign(data, { n: b.n, long: b.long });
            const key = `${lang}-${b.name}-${sizeName(size)}`;
            await open(page);
            for (const state of ['stored', 'file'] as const) {
              if (state === 'file') await readFile(page);
              for (const name of ['file', 'will'] as const) {
                await step(page, name);
                const m = await read(page);
                fs.writeFileSync(path.join(OUT, `measure-${key}-${state}-panel-${name}.json`), JSON.stringify(m));
                await page.screenshot({ path: path.join(OUT, `${key}-${state}-panel-${name}.png`) });
                expect.soft(m.overflow, `${key} ${state}, the ${name} panel: nothing scrolls`).toEqual(FITS);
              }
              if (state === 'file') await rowsAndSave(page, key, data);
              await step(page, 'building');
              await read(page);
              await page.screenshot({ path: path.join(OUT, `${key}-building-${state}.png`) });
              // the page shown stays when a file is read: back to the roof before the pages are read in turn
              for (let i = 0; i < 45 && (await up(page).count()) && (await up(page).isEnabled()); i++) await up(page).click();
              const all = await pages(page, `${key}-${state}`, mobile);
              const n = b.n + (state === 'file' ? 1 : 0); // the file adds a floor on the roof
              expect.soft(all.flat(), `${key} ${state}: every floor is on one page, from the roof down`).toEqual(Array.from({ length: n }, (_, i) => n - 1 - i));
              // a phone's page has no room for another floor beside the car park (four lines of spaces): it may stand alone, and nothing else
              expect.soft(all.filter((p) => p.length === 1 && !(mobile && p[0] === 0)), `${key} ${state}: no page with one floor`).toEqual([]);
              if (b.n === 3) expect.soft(all.length, `${key} ${state}: a low building is one page, without page keys`).toBe(1);
            }
          }
        });
      }
    }
  }

  test('a window made lower divides the floors anew, a page key keeps the focus, and the page shown stays', async ({ page }, info) => {
    const [from, to] = LOWER[info.project.name];
    await page.setViewportSize(from);
    await install(page, 'he', { n: 40, long: false });
    await open(page);
    await step(page, 'building');
    await down(page).focus();
    await page.keyboard.press('Enter');
    const before = await read(page);
    expect(before.floors[0]).toBeLessThan(39);
    expect(before.focus).toBe('data-floors-down');
    await page.setViewportSize(to);
    const after = await read(page);
    expect(after.overflow).toEqual(FITS);
    await expect(importer(page).locator('.cols > [data-step="building"]'), 'the panel worked on is the one shown').toBeVisible();
    expect(after.focus, 'a page key still holds the focus').toMatch(/^data-floors-(up|down)$/);
    expect(after.floors, 'the first floor of the page shown is still on the page').toContain(before.floors[0]);
    expect(after.floors.length).toBeLessThan(before.floors.length);
    await page.setViewportSize(from);
    const back = await read(page);
    expect(back.overflow).toEqual(FITS);
    expect(back.floors, 'and a higher one gives it its floors back').toContain(before.floors[0]);
    expect(back.floors.length).toBe(before.floors.length);
  });

  // FLAKY-TENANTS-2790, as in evidence-tenants-structure-building-page-2760
  test('a window made lower, then higher: no painted frame scrolls - the new size is fitted before it is painted', async ({ page }, info) => {
    test.setTimeout(120_000);
    const width = info.project.name === 'mobile' ? 390 : info.project.name === 'tablet' ? 1024 : 1280;
    const [low, high] = info.project.name === 'mobile' ? [640, 940] : [600, 900];
    await page.setViewportSize({ width, height: high });
    await install(page, 'he', { n: 40, long: true });
    await open(page);
    const painted = await watchPainted(page);
    const heights = Array.from({ length: (high - low) / 20 + 1 }, (_, i) => high - 20 * i);
    for (const height of [...heights, ...heights.slice(0, -1).reverse()]) {
      await page.setViewportSize({ width, height });
      expect.soft((await read(page)).overflow, `${width}x${height}: nothing scrolls once the size is told`).toEqual(FITS);
    }
    expect(await painted.scrolled(), `${width} px wide, ${low}-${high} px tall: the sizes that were painted scrolling`).toEqual([]);
  });
});
