import { test, expect, type Page } from '@playwright/test';
import { floorCells, shortNumbers } from '../src/tenants/floor-cells';
import { openForms } from './helpers/form-page';

// FLOOR-MAP-UNIT-NUMBERS-2850: in the pictures of the building (residents, payments) every number of a unit is read, whole or without the beginning that its
// floor shares. A cut number is another number: "40" twelve times for 401 to 412. The real element on a mocked page, in the width of the project.
//   npx playwright test tests/unit-floor-map-numbers-2850.spec.ts (three sizes); SW_FORM_SRC=<a src directory>: on other code
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });

const row = (from: number, n: number, before = '') => Array.from({ length: n }, (_, i) => `${before}${from + i}`);
/** level -> the labels of the floor */
const BUILDING: [number, string[]][] = [
  [12, row(1201, 12)], [11, row(1101, 16)], [5, row(501, 6)], [4, row(401, 12)], [3, row(301, 8)], [2, row(201, 16)], [1, row(5, 12, 'A')], [0, ['S1', 'S2', '11', '12']], [-1, row(1, 8)],
];

const PICTURES = ['residents', 'payments'] as const;
type Picture = (typeof PICTURES)[number];

async function draw(page: Page, what: Picture, dir: 'rtl' | 'ltr', building: [number, string[]][], width: number, height: number): Promise<void> {
  await openForms(page, [`import '../tenants/${what}-picture';`], () => undefined);
  await page.evaluate(async ([tag, d, floors, w, h]) => {
    document.documentElement.dir = d;
    document.body.style.margin = '12px';
    const units = floors.map(([level, labels]) => labels.map((label, i) => ({ id: `u${level}-${i}`, floor_id: `f${level}`, label, type: 'apartment', kind: 'apartment', entrance: '', sort_order: i, state: ['paid', 'late', 'exempt', 'none', 'reported', 'unpaid'][i % 6] })));
    const box = Object.assign(document.createElement('div'), { id: 'box' });
    box.style.cssText = `display:flex;flex-direction:column;inline-size:${w}px;block-size:${h}px`;
    box.append(Object.assign(document.createElement(tag), {
      name: 'מגדל האלה', selected: 'u4-11', floor: 'f4',
      structure: { floors: floors.map(([level], i) => ({ id: `f${level}`, name: `קומה ${level}`, level, units: units[i] })) },
      floors: floors.map(([level], i) => ({ id: `f${level}`, name: `קומה ${level}`, level, units: units[i] })),
      reach: new Map(units.flat().map((u, i) => [u.id, { reach: ['app', 'wa', 'none', 'empty'][i % 4], cards: 1 }])),
    }));
    document.body.append(box);
    await document.fonts.ready;
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  }, [`tenants-${what}-picture`, dir, building, width, height] as const);
}

/** Every unit as it is drawn: `cut` when a part of its number is outside its cell. */
const cells = (page: Page) => page.locator('tenants-residents-picture, tenants-payments-picture').evaluate((el) => [...el.shadowRoot!.querySelectorAll<HTMLElement>('.fl')].map((fl) => ({
  floor: fl.dataset.floor ?? '',
  units: [...fl.querySelectorAll<HTMLElement>('button.u')].map((u) => {
    const span = u.querySelector('span') as HTMLElement;
    const text = span.textContent ?? '';
    const range = document.createRange();
    range.selectNodeContents(span);
    const t = range.getBoundingClientRect();
    const b = u.getBoundingClientRect();
    const name = u.getAttribute('aria-label') ?? '';
    const ink = parseFloat(getComputedStyle(u).fontSize) * 0.36; // half the height of a digit: its line is higher, and empty above and below
    const mid = (t.top + t.bottom) / 2;
    return { text, name, title: u.title, cut: !!text && (t.left < b.left - 0.5 || t.right > b.right + 0.5 || mid - ink < b.top || mid + ink > b.bottom) };
  }),
})));

const sideways = (page: Page) => page.evaluate(() => {
  const box = document.getElementById('box') as HTMLElement;
  const el = box.firstElementChild as HTMLElement;
  return { page: document.documentElement.scrollWidth - document.documentElement.clientWidth, over: Math.max(0, Math.round((el.shadowRoot!.querySelector('.ground') as HTMLElement).getBoundingClientRect().bottom - box.getBoundingClientRect().bottom)), scrolls: [...el.shadowRoot!.querySelectorAll('*')].some((x) => /auto|scroll/.test(getComputedStyle(x).overflowY)) };
});

for (const what of PICTURES) for (const dir of ['rtl', 'ltr'] as const) {
  test(`${what}: every number of every floor is read, ${dir}`, async ({ page }, info) => {
    const wide = page.viewportSize()?.width ?? 0;
    for (const width of wide > 1099 ? [242, 170] : [Math.min(440, wide - 56)]) {
      await draw(page, what, dir, BUILDING, width, 480);
      const drawn = await cells(page);
      const bad: string[] = [];
      for (const [level, labels] of BUILDING) {
        const units = drawn.find((f) => f.floor === `f${level}`)?.units ?? [];
        expect(units.length).toBe(labels.length);
        units.forEach((u, i) => {
          const label = labels[i] ?? '';
          if (u.cut || !u.text || !label.endsWith(u.text)) bad.push(`${width}px, ${label}: "${u.text}"${u.cut ? ' cut' : ''}`);
          expect(`${u.name} | ${u.title}`.split(label).length, 'the name and the title say the whole number').toBeGreaterThan(2);
        });
        if (new Set(units.map((u) => u.text)).size !== labels.length) bad.push(`${width}px, floor ${level}: the same text twice`);
      }
      if (process.env.SW_SHOTS_DIR) await page.locator('#box').screenshot({ path: `${process.env.SW_SHOTS_DIR}/${what}-${dir}-${width}-${info.project.name}.png` });
      expect(bad).toEqual([]);
      expect(await sideways(page)).toEqual({ page: 0, over: 0, scrolls: false });
    }
  });
}

for (const what of PICTURES) test(`${what}: in a building too high for lines a number is short or not drawn, and never cut`, async ({ page }) => {
  const tower: [number, string[]][] = Array.from({ length: 24 }, (_, i) => [24 - i, row((24 - i) * 100 + 1, i % 2 ? 16 : 8)]);
  await draw(page, what, 'rtl', tower, 242, 480);
  if (process.env.SW_SHOTS_DIR) await page.locator('#box').screenshot({ path: `${process.env.SW_SHOTS_DIR}/tower-${what}-${test.info().project.name}.png` });
  const drawn = (await cells(page)).flatMap((f) => f.units);
  expect(drawn.filter((u) => u.cut).map((u) => `${u.name}: ${u.text}`)).toEqual([]);
  expect(drawn.filter((u) => u.text).length, 'the floors of eight are read').toBeGreaterThanOrEqual(12 * 8);
  expect(await sideways(page)).toEqual({ page: 0, over: 0, scrolls: false });
});

/** The floors' own numbers and the corner mark of a late unit, by the ink of the numbers. */
const lowCells = (page: Page) => page.locator('tenants-residents-picture, tenants-payments-picture').evaluate((el) => {
  const out: string[] = [];
  for (const cell of el.shadowRoot!.querySelectorAll<HTMLElement>('.fno, button.u')) {
    const range = document.createRange();
    range.selectNodeContents(cell);
    const t = range.getBoundingClientRect();
    const b = cell.getBoundingClientRect();
    const top = (t.top + t.bottom) / 2 - parseFloat(getComputedStyle(cell).fontSize) * 0.36;
    if (!cell.textContent?.trim()) continue;
    if (top < b.top - 0.5 || 2 * ((t.top + t.bottom) / 2) - top > b.bottom + 0.5) out.push(`${cell.textContent.trim()} is cut`);
    const mark = getComputedStyle(cell, '::after');
    if (mark.content !== 'none' && b.top + parseFloat(mark.height) + parseFloat(mark.borderBottomWidth) > top + 0.5) out.push(`${cell.textContent.trim()} is under the mark`);
  }
  return out;
});

for (const what of PICTURES) for (const dir of ['rtl', 'ltr'] as const) test(`${what}: 24 floors in a low picture, as on a tablet: the numbers of the units and of the floors are whole, ${dir}`, async ({ page }, info) => {
  await draw(page, what, dir, Array.from({ length: 24 }, (_, i) => [24 - i, row((24 - i) * 100 + 1, i % 2 ? 16 : 8)]), info.project.name === 'mobile' ? 334 : 410, 372);
  if (process.env.SW_SHOTS_DIR) await page.locator('#box').screenshot({ path: `${process.env.SW_SHOTS_DIR}/low-${what}-${dir}-${info.project.name}.png` });
  expect((await cells(page)).flatMap((f) => f.units).filter((u) => u.text).length).toBeGreaterThan(280);
  expect(await lowCells(page)).toEqual([]);
});

test('the shared beginning goes, and two numbers never become one', () => {
  expect(shortNumbers(row(401, 12))).toEqual(['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12']);
  expect(shortNumbers(row(1201, 3))).toEqual(['01', '02', '03']);
  expect(shortNumbers(['A1', 'A2'])).toEqual(['A1', 'A2']);
  expect(shortNumbers(row(5, 8, 'A'))).toEqual(['5', '6', '7', '8', '9', '10', '11', '12']);
  for (const same of [['99', '100', '101'], ['S1', '11'], ['7'], []]) expect(shortNumbers(same)).toEqual(same);
  const wide = (t: string) => t.length * 7;
  expect(floorCells(row(401, 6), 206, 4, wide)).toEqual({ lines: 1, texts: row(401, 6), fits: true });
  expect(floorCells(row(401, 12), 290, 4, wide)).toMatchObject({ lines: 1, fits: true, texts: shortNumbers(row(401, 12)) });
  expect(floorCells(row(401, 12), 206, 4, wide)).toMatchObject({ lines: 2, texts: row(401, 12) });
  expect(floorCells(row(401, 16), 206, 4, wide, 1).fits).toBe(false);
  expect(floorCells(['401', '402', 'מחסן ראשי'], 90, 4, wide), 'a name does not decide').toMatchObject({ lines: 1, fits: true });
});
