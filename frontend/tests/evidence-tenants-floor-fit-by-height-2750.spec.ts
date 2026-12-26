import { test, expect, type Locator, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installGeneratorMock, url } from './generator-mocks';
import { settle } from './helpers/settle';
import { named, unitTypes } from './helpers/unit-types';
import { sizeTold } from './helpers/window-size';

// TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750 (docs/changes/TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750.md): the structure screen's floor
// step fits the height it is given, MEASURED - not fixed thresholds of width and height. Found by the three rows before it
// (TENANTS-STRUCTURE-FLOOR-PAGING-PHONE / -FLOOR-STEP-LOW-PHONE / -FLOOR-PAGING-TABLET-2750, their questions 1a): phones 700-885 px tall
// scrolled the floor step (390x700: 126 / 133 px; 412x780: 32 / 53 px, Hebrew / English), a low computer window scrolled with a floor
// of 8 (1280x720: 6 / 41 px; 1024x700: 38 / 40 px; there the quick start alone scrolled 9 / 40 px with any floor). The owner's rule:
// a control screen never scrolls, at any size.
// Measured here on the REAL build against a mocked API, at every size of the row (phones 360x640 to 412x915, the tablet 768x1024,
// 1024x700 and 1024x768, the computer 1280x720 and 1440x900), floors of 4, 8 and 12 apartments, Hebrew and English: nothing scrolls -
// the card, the list alone (when the step shows one thing at a time), the second page of a paged list, and the "remove" question of an
// apartment with cards. A page of the list never shows more than the width's page (the phone 4, a tablet 6, a computer 8). Resizing the
// window measures again, both ways (a smaller window pages tighter, the larger one gets its rows back), the layout holds still once
// measured (no jitter), and a sweep of window heights never scrolls. The keys of a paged list stand beside it on every width (the
// computer's row of keys under the list cost a row of height), at the reading end. Loading, error, no buildings and an empty floor never
// scroll either. Invented data only.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-tenants-floor-fit-by-height-2750.spec.ts --workers=1
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../test-results/tenants-floor-fit-2750');
// UNIT-TYPES-2780: every unit of an answer carries its type and its name, as the server sends them
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(named(body)) });
const NOW = '2027-03-01T08:00:00Z';
const MANAGER = ['tenants.view', 'tenants.manage', 'tenants.structure', 'tenants.configure', 'notices.view'];
const NF = { code: 'not_found', user_message: 'x', retryable: false, correlation_id: 'm', details: {} };
const BOOM = { code: 'internal', user_message: 'x', retryable: false, correlation_id: 'm', details: {} };
type Lang = 'he' | 'en';
type Size = { width: number; height: number };
type U = { id: string; label: string; kind: string; cards: number };
type F = { id: string; name: string; level: number; units: U[] };
/** What the mock serves: the floor size, and the screen's state (`ready` a building; `no-units` with an empty fourth floor). */
type Data = { n: number; state: 'ready' | 'loading' | 'error' | 'empty' | 'no-units' };

/** The sizes of the row, each on the project whose device it is (the phone project emulates a touch phone). */
const SIZES: Record<string, Size[]> = {
  mobile: [{ width: 360, height: 640 }, { width: 390, height: 700 }, { width: 412, height: 780 }, { width: 390, height: 844 }, { width: 390, height: 885 },
    { width: 412, height: 915 }],
  tablet: [{ width: 768, height: 1024 }, { width: 1024, height: 700 }, { width: 1024, height: 768 }],
  desktop: [{ width: 1280, height: 720 }, { width: 1440, height: 900 }],
};
/** The most a page of the list shows at a width: the phone 4, a tablet (768-1279 px) 6, a computer 8. */
const CAP: Record<string, number> = { mobile: 4, tablet: 6, desktop: 8 };
const FITS = { pageX: 0, pageY: 0, shellX: 0, shellY: 0 };
const sizeName = (s: Size) => `${s.width}x${s.height}`;
const LABELS: Record<Lang, { prev: string; next: string }> = {
  he: { prev: 'הדירות הקודמות', next: 'הדירות הבאות' },
  en: { prev: 'Previous apartments', next: 'Next apartments' },
};

/** Three floors, as the neighbouring specs: the ground floor (parking, a storeroom), floor 1 with `n` apartments, floor 2 with two. */
function floorsOf(d: Data): F[] {
  const floors: F[] = [
    { id: 'f0', name: 'קרקע', level: 0, units: [{ id: 'p1', label: 'ח1', kind: 'parking', cards: 0 }, { id: 'p2', label: 'ח2', kind: 'parking', cards: 0 },
      { id: 's1', label: 'מ1', kind: 'storage', cards: 0 }] },
    { id: 'f1', name: 'קומה 1', level: 1, units: Array.from({ length: d.n }, (_, i) => ({ id: `a${i + 1}`, label: String(i + 1), kind: 'apartment', cards: i < 2 ? 2 - i : 0 })) },
    { id: 'f2', name: 'קומה 2', level: 2, units: [{ id: 'b1u', label: '21', kind: 'apartment', cards: 1 }, { id: 'b2u', label: '22', kind: 'apartment', cards: 0 }] },
  ];
  if (d.state === 'no-units') floors.push({ id: 'f3', name: 'קומה 3', level: 3, units: [] });
  return floors;
}

function editor(floors: F[]) {
  return {
    building_id: 'b1', building_name: 'בניין הדקל', site_kind: 'residential', revision: 'r1', can_edit: true, can_manage: true,
    units: floors.reduce((n, f) => n + f.units.length, 0), cards: floors.reduce((n, f) => n + f.units.reduce((m, u) => m + u.cards, 0), 0),
    floors: floors.map((f) => ({ id: f.id, name: f.name, level: f.level, cards: f.units.reduce((m, u) => m + u.cards, 0), removable: !f.units.length, units: f.units.map((u) => ({ ...u, revision: 1, floor_id: f.id,
      entrance: '', sort_order: 0, state: u.cards ? 'occupied' : 'empty', area_centi: null })) })),
    limits: { per_floor: 60, add_floors: 100, level_min: -10, level_max: 200, label_max: 40, import_bytes: 983040, import_rows: 5000 },
  };
}

function summary(floors: F[], empty: boolean) {
  return {
    kind: 'residential',
    buildings: empty ? [] : [{ id: 'b1', name: 'בניין הדקל', site_id: 's1', site_name: 'אתר לדוגמה', kind: 'residential', floors: floors.length,
      units: floors.reduce((n, f) => n + f.units.length, 0), cards: 4, committee: false, can_manage: true, sees_phones: false }],
    can: { view: true, manage: true, structure: true, phones: false, file: false, file_export: false, reveal: false, messages_send: false, messages_urgent: false,
      receipts: false, inbox: false, inbox_committee: false, payments_view: false, payments_manage: false, committee: false, configure: true },
  };
}

/** The mocked API; `data` is read on every request, so the next load serves another floor or state (reads only: a write answers 404). */
async function install(page: Page, lang: Lang, data: Data) {
  await page.clock.setFixedTime(new Date(NOW));
  await installGeneratorMock(page, { perms: MANAGER, count: 0, modules: { tickets: false, notices: true, tenants: true, tenants_kind: 'residential' } as unknown as { tickets: boolean } });
  if (lang === 'en') {
    // the English session as the interface keeps it: the stored choice and the account preference (registered after the mock layer so it wins)
    await page.addInitScript(() => { try { localStorage.setItem('sw.ui.lang', 'en'); } catch { /* about:blank has no storage */ } });
    await page.route('**/api/v1/me/prefs', (r) => json(r, { prefs: { 'ui.lang': 'en' }, stored: ['ui.lang'], updated_at: null }));
  }
  await page.route('**/api/v1/notices**', (route) => json(route, { notices: [], can: { view: true, manage: false, manage_all: false, push: false, boards: false, configure: false }, now: NOW,
    defaults: { default_days: 7, default_severity: 'info', push_default: 'by_severity' } }));
  await page.route('**/api/v1/tenants/**', (route) => {
    const p = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    const floors = floorsOf(data);
    if (p === 'tenants/summary') {
      if (data.state === 'loading') return; // never answered: the screen stays loading
      if (data.state === 'error') return json(route, BOOM, 500);
      return json(route, summary(floors, data.state === 'empty'));
    }
    if (p === 'tenants/unit-types') return json(route, unitTypes());
    if (p === 'tenants/buildings/b1/structure/editor') return json(route, editor(floors));
    if (p === 'tenants/buildings/b1/structure') return json(route, { building_id: 'b1', revision: 'r1', floors: editor(floors).floors });
    return json(route, NF, 404);
  });
}

/** How far the page and the shell's scroller overflow, both ways (0 = they fit; the control-screen rule), with the floor step's parts. */
async function measure(page: Page) {
  await sizeTold(page);
  await settle(page);
  return page.evaluate(() => {
    const doc = document.scrollingElement as HTMLElement;
    const main = document.querySelector('sw-app')?.shadowRoot?.querySelector('main') as HTMLElement | null;
    const find = (r: Document | ShadowRoot): Element | null => {
      const hit = r.querySelector('tenants-structure');
      if (hit) return hit;
      for (const el of r.querySelectorAll('*')) {
        const deep = el.shadowRoot ? find(el.shadowRoot) : null;
        if (deep) return deep;
      }
      return null;
    };
    const host = find(document);
    const root = host?.shadowRoot;
    const h = (sel: string) => Math.round((root?.querySelector(sel) as HTMLElement | null)?.getBoundingClientRect().height ?? -1);
    return {
      overflow: { pageX: doc.scrollWidth - doc.clientWidth, pageY: doc.scrollHeight - doc.clientHeight,
        shellX: main ? main.scrollWidth - main.clientWidth : 0, shellY: main ? main.scrollHeight - main.clientHeight : 0 },
      parts: { main: main?.clientHeight ?? -1, top: h('.top'), steps: h('.steps'), floor: h('[data-structure-floor]'), list: h('[data-unit-list]'),
        pager: h('[data-unit-pager]'), back: h('[data-unit-back]'), card: h('[data-cell-edit]'), ask: h('[data-blocked]'), copy: h('[data-copy-box]'),
        who: h('[data-structure-floor] .who'), cells: root?.querySelectorAll('[data-unit-list] .ucell').length ?? -1,
        oneByOne: !!root?.querySelector('[data-structure-floor][data-view]'), panelsOneByOne: !!host?.hasAttribute('data-fit-steps') },
    };
  });
}

/**
 * The layout holds still once measured: the floor step's shape (the cells shown, list or card, the panels side by side or one at a time,
 * the floor panel's height) read on 20 frames in a row - the distinct shapes seen (1 = no jitter).
 */
async function shapes(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const find = (r: Document | ShadowRoot): Element | null => {
      const hit = r.querySelector('tenants-structure');
      if (hit) return hit;
      for (const el of r.querySelectorAll('*')) {
        const deep = el.shadowRoot ? find(el.shadowRoot) : null;
        if (deep) return deep;
      }
      return null;
    };
    const seen = new Set<string>();
    for (let i = 0; i < 20; i++) {
      await new Promise<void>((r) => requestAnimationFrame(() => r()));
      const host = find(document);
      const root = host?.shadowRoot;
      const floor = root?.querySelector('[data-structure-floor]') as HTMLElement | null;
      seen.add([root?.querySelectorAll('[data-unit-list] .ucell').length ?? -1, floor?.getAttribute('data-view') ?? '', host?.hasAttribute('data-fit-steps'),
        Math.round(floor?.getBoundingClientRect().height ?? -1)].join('|'));
    }
    return [...seen];
  });
}

const structure = (page: Page) => page.locator('sw-app tenants-index tenants-structure');
/**
 * The panels of the editor and the focus (review of the row, F-1 / F-5): whether they stand one at a time, the step chosen, the panels
 * on screen, and what holds the focus inside the screen - its panel, its stepper, its data attributes, and a field's value and caret.
 */
async function panels(page: Page) {
  await sizeTold(page);
  await settle(page);
  return page.evaluate(() => {
    const find = (r: Document | ShadowRoot): Element | null => {
      const hit = r.querySelector('tenants-structure');
      if (hit) return hit;
      for (const el of r.querySelectorAll('*')) {
        const deep = el.shadowRoot ? find(el.shadowRoot) : null;
        if (deep) return deep;
      }
      return null;
    };
    const host = find(document) as HTMLElement;
    const root = host.shadowRoot as ShadowRoot;
    const a = root.activeElement as HTMLElement | null;
    const field = a instanceof HTMLInputElement ? a : null;
    return {
      steps: host.hasAttribute('data-fit-steps'),
      step: (root.querySelector('[data-structure-steps]') as unknown as { value?: string } | null)?.value ?? '',
      shown: [...root.querySelectorAll('.cols > [data-step]')].filter((e) => e.getClientRects().length > 0).map((e) => (e as HTMLElement).dataset.step ?? ''),
      focus: a ? [a.closest('.cols > [data-step]')?.getAttribute('data-step') ?? '-', a.closest('[data-stepper]')?.getAttribute('data-stepper') ?? '-',
        a.getAttributeNames().filter((n) => n.startsWith('data-') && !n.startsWith('data-sw-')).join(',')].join(' / ') : 'none',
      value: field?.value ?? null,
      caret: field ? field.selectionStart : null,
    };
  });
}
/** The measurements of a state, one file each (the change note's tables read them). */
function keep(key: string, value: unknown) {
  fs.writeFileSync(path.join(OUT, `measure-${key}.json`), JSON.stringify(value));
}
async function shot(page: Page, name: string) {
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
}
/** The structure screen (loaded afresh) with apartment 1 of floor 1 picked in the building's picture. */
async function openFloor(page: Page) {
  await page.goto('about:blank');
  await page.goto(url('/tenants/structure'));
  const s = structure(page);
  await expect(s.locator('[data-structure-picture]')).toBeVisible({ timeout: 30_000 });
  await s.locator('[data-structure-picture] [data-unit="a1"]').click();
  await expect(s.locator('[data-cell-edit="1"]')).toBeVisible();
  await settle(page);
  return s;
}
/** The keys of a paged list: at least 44 px, named in the page's language, beside the list (not under it). */
async function checkKeys(s: Locator, lang: Lang, what: string) {
  const list = await s.locator('[data-unit-list]').boundingBox();
  for (const [k, name] of [['[data-unit-prev]', LABELS[lang].prev], ['[data-unit-next]', LABELS[lang].next]] as const) {
    const key = s.locator(`[data-unit-pager] ${k}`);
    await expect(key).toHaveAttribute('aria-label', name);
    const box = await key.boundingBox();
    expect.soft(Math.round(box?.width ?? 0), `${what}: a pager key is at least 44 px wide`).toBeGreaterThanOrEqual(44);
    expect.soft(Math.round(box?.height ?? 0), `${what}: a pager key is at least 44 px high`).toBeGreaterThanOrEqual(44);
    expect.soft(Math.round(box?.y ?? 0), `${what}: the key stands beside the list, not under it`).toBeLessThan(Math.round((list?.y ?? 0) + (list?.height ?? 0)));
  }
}

test.describe('TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750 the floor step fits the height it is given, measured', () => {
  test.describe.configure({ mode: 'parallel' });
  test.beforeAll(() => fs.mkdirSync(OUT, { recursive: true }));

  for (const lang of ['he', 'en'] as const) {
    for (const [project, sizes] of Object.entries(SIZES)) {
      for (const size of sizes) {
        test(`${lang} ${sizeName(size)}: floors of 4, 8 and 12 never scroll - the card, the list, the second page, the question`, async ({ page }, info) => {
          test.skip(info.project.name !== project, `the ${project} project's size`);
          const data: Data = { n: 4, state: 'ready' };
          await page.setViewportSize(size);
          await install(page, lang, data);
          for (const n of [4, 8, 12]) {
            data.n = n;
            const key = `${lang}-${n}-${sizeName(size)}`;
            const fits = (what: string, m: Awaited<ReturnType<typeof measure>>) => expect.soft(m.overflow, `${key} ${what}: nothing scrolls`).toEqual(FITS);
            const s = await openFloor(page);
            const list = s.locator('[data-unit-list]');
            const cells = s.locator('[data-unit-list] .ucell');
            const back = s.locator('[data-unit-back]');
            // the apartment picked in the picture: its card - beside the list, or alone with the back key when both do not fit
            const card = await measure(page);
            keep(`${key}-card`, card);
            fits('the card of apartment 1', card);
            await shot(page, `card-${key}`);
            const oneByOne = (await back.count()) > 0;
            if (oneByOne) {
              await expect(list, `${key}: one thing at a time - the card in the list's place`).toHaveCount(0);
              await back.click();
              await expect(s.locator('[data-cell-edit]'), `${key}: the list alone`).toHaveCount(0);
              await expect(back).toHaveCount(0);
            } else {
              await expect(list, `${key}: the list beside the card`).toBeVisible();
            }
            const shown = await cells.count();
            expect.soft(shown, `${key}: a page shows whole rows of two, at least one`).toBeGreaterThanOrEqual(Math.min(2, n));
            expect.soft(shown, `${key}: a page never shows more than the width's page`).toBeLessThanOrEqual(CAP[project]);
            const first = await measure(page);
            keep(`${key}-list`, first);
            fits('the list, page 1', first);
            if (oneByOne) await shot(page, `list-${key}`);
            if (shown < n) {
              await checkKeys(s, lang, key);
              await s.locator('[data-unit-next]').click();
              await expect(cells.first()).toHaveAttribute('data-cell', String(shown + 1));
              const second = await measure(page);
              keep(`${key}-p2`, second);
              fits('the list, page 2', second);
              expect.soft(second.parts.list, `${key}: a short last page keeps the height of a full one`).toBe(first.parts.list);
              await s.locator('[data-unit-prev]').click();
              await expect(cells.first()).toHaveAttribute('data-cell', '1');
            } else {
              await expect(s.locator('[data-unit-pager]'), `${key}: one page, no keys`).toHaveCount(0);
            }
            // the "remove" question of apartment 1 (it holds two cards: the move of its cards) in the card's place
            if (oneByOne) await s.locator('[data-unit-list] .ucell[data-cell="1"]').click();
            await s.locator('[data-remove]').click();
            await expect(s.locator('[data-blocked="1"]')).toBeVisible();
            const ask = await measure(page);
            keep(`${key}-ask`, ask);
            fits('the question of apartment 1', ask);
            expect((await shapes(page)).length, `${key}: the layout holds still once measured`).toBe(1);
          }
        });
      }
    }

    test(`${lang}: the computer's window resized - the list pages tighter, then gets its rows back; the keys at the reading end`, async ({ page }, info) => {
      test.skip(info.project.name !== 'desktop', 'the computer project');
      const data: Data = { n: 12, state: 'ready' };
      await page.setViewportSize({ width: 1440, height: 900 });
      await install(page, lang, data);
      const s = await openFloor(page);
      const cells = s.locator('[data-unit-list] .ucell');
      await expect(cells, '1440x900: 8 a page').toHaveCount(8);
      await checkKeys(s, lang, '1440x900');
      // the keys stand at the list's reading end: on its left in Hebrew, on its right in English
      const list = (await s.locator('[data-unit-list]').boundingBox())!;
      const next = (await s.locator('[data-unit-next]').boundingBox())!;
      if (lang === 'he') expect(next.x + next.width, 'Hebrew: the keys on the left of the list').toBeLessThanOrEqual(list.x + 1);
      else expect(next.x, 'English: the keys on the right of the list').toBeGreaterThanOrEqual(list.x + list.width - 1);
      expect.soft((await measure(page)).overflow, '1440x900: nothing scrolls').toEqual(FITS);
      await page.setViewportSize({ width: 1280, height: 720 });
      const low = await measure(page);
      keep(`${lang}-resize-1280x720`, low);
      expect.soft(low.overflow, '1280x720 after a resize: nothing scrolls').toEqual(FITS);
      expect(low.parts.cells, '1280x720: fewer apartments a page').toBeLessThan(8);
      expect((await shapes(page)).length, '1280x720: the layout holds still').toBe(1);
      await page.setViewportSize({ width: 1440, height: 900 });
      await sizeTold(page);
      await settle(page);
      await expect(cells, 'back at 1440x900: 8 a page again').toHaveCount(8);
      await expect(s.locator('[data-cell-edit="1"]'), 'the chosen apartment stays chosen').toBeVisible();
      expect.soft((await measure(page)).overflow, '1440x900 again: nothing scrolls').toEqual(FITS);
    });

    test(`${lang}: the phone turned lower and back - one thing at a time, then the list and the card together again`, async ({ page }, info) => {
      test.skip(info.project.name !== 'mobile', 'the phone project');
      const data: Data = { n: 8, state: 'ready' };
      await page.setViewportSize({ width: 390, height: 844 });
      await install(page, lang, data);
      const s = await openFloor(page);
      await expect(s.locator('[data-unit-list]'), '390x844: the list and the card together').toBeVisible();
      await page.setViewportSize({ width: 390, height: 700 });
      const low = await measure(page);
      keep(`${lang}-resize-390x700`, low);
      expect.soft(low.overflow, '390x700 after a resize: nothing scrolls').toEqual(FITS);
      await expect(s.locator('[data-cell-edit="1"]'), 'the chosen apartment\'s card stays').toBeVisible();
      await expect(s.locator('[data-unit-list]'), '390x700: the card alone').toHaveCount(0);
      await expect(s.locator('[data-unit-back]')).toBeVisible();
      await page.setViewportSize({ width: 390, height: 844 });
      await sizeTold(page);
      await settle(page);
      await expect(s.locator('[data-unit-list]'), 'back at 390x844: the list and the card together again').toBeVisible();
      await expect(s.locator('[data-unit-back]')).toHaveCount(0);
      expect.soft((await measure(page)).overflow, '390x844 again: nothing scrolls').toEqual(FITS);
    });

    // review F-1: a wide window that turns the panels one at a time (measured) shows the panel being worked on - the last action's (a
    // pointer, the focus, a step chosen after), else the one holding the focus - not the step chosen before (the building, at first);
    // the focus stays where it was. 1280x620: the panels turn in both languages (he below 630, en below 670) and the quick start alone
    // fits (from 610 px; at 600 it is 8 px taller than the screen in any layout - the change note's question 6)
    test(`${lang}: the panels turn one at a time - the panel being worked on stays on screen, with its focus (review F-1)`, async ({ page }, info) => {
      test.skip(info.project.name !== 'desktop', 'the computer project');
      const data: Data = { n: 12, state: 'ready' };
      await page.setViewportSize({ width: 1280, height: 800 });
      await install(page, lang, data);
      await page.goto(url('/tenants/structure'));
      const s = structure(page);
      await expect(s.locator('[data-structure-picture]')).toBeVisible({ timeout: 30_000 });
      expect((await panels(page)).steps, '1280x800: the panels side by side').toBe(false);
      // the focus on the quick start's "apartments per floor" plus key, then the window lower
      await s.locator('[data-structure-wizard] [data-stepper="per"] [data-more]').click();
      await page.setViewportSize({ width: 1280, height: 620 });
      expect.soft(await panels(page), '1280x620 with the focus in the quick start: the quick start is the panel shown, its key focused')
        .toMatchObject({ steps: true, step: 'wizard', shown: ['wizard'], focus: 'wizard / per / data-more' });
      expect.soft((await measure(page)).overflow, '1280x620, the quick start: nothing scrolls').toEqual(FITS);
      // side by side again; a click on the floor panel's title (it takes no focus), then lower: the floor panel
      await page.setViewportSize({ width: 1280, height: 800 });
      await expect.poll(async () => (await panels(page)).steps, '1280x800 again: side by side').toBe(false);
      await s.locator('[data-structure-floor] h3 > span').first().click();
      await page.setViewportSize({ width: 1280, height: 600 });
      expect.soft(await panels(page), '1280x600 after a click in the floor panel: the floor panel is shown')
        .toMatchObject({ steps: true, step: 'floor', shown: ['floor'] });
      expect.soft((await measure(page)).overflow, '1280x600, the floor: nothing scrolls').toEqual(FITS);
    });

    // review F-5: typing in the card when the layout tightens (a lower window here; a font that loads, elsewhere) - the card is drawn
    // anew alone, and its field keeps the focus, the text typed and the caret
    test(`${lang}: the phone turned lower while typing in the card - the field keeps the focus, the text and the caret (review F-5)`, async ({ page }, info) => {
      test.skip(info.project.name !== 'mobile', 'the phone project');
      const data: Data = { n: 8, state: 'ready' };
      await page.setViewportSize({ width: 390, height: 844 });
      await install(page, lang, data);
      const s = await openFloor(page);
      await expect(s.locator('[data-unit-list]'), '390x844: the list and the card together').toBeVisible();
      const name = s.locator('[data-cell-edit="1"] [data-unit-name]');
      await name.fill('12');
      await name.evaluate((el: HTMLInputElement) => el.setSelectionRange(1, 1));
      expect(await panels(page), '390x844: typing in the name field').toMatchObject({ value: '12', caret: 1 });
      await page.setViewportSize({ width: 390, height: 700 });
      await expect(s.locator('[data-unit-back]'), '390x700: the card alone').toBeVisible();
      expect.soft(await panels(page), '390x700: the name field keeps the focus, the text and the caret')
        .toMatchObject({ focus: 'floor / - / data-unit-name', value: '12', caret: 1 });
      expect.soft((await measure(page)).overflow, '390x700 while typing: nothing scrolls').toEqual(FITS);
    });

    test(`${lang}: a sweep of window heights never scrolls the floor step, and every size holds still`, async ({ page }, info) => {
      const width = info.project.name === 'mobile' ? 390 : info.project.name === 'tablet' ? 1024 : 1280;
      // a phone from the lowest phone of the row's sizes (360x640) up: lower than that the card alone - its kind choices on two lines in
      // English - is taller than the screen (390x600: 8 px; the change note's question 3)
      const [from, to] = info.project.name === 'mobile' ? [640, 940] : [600, 880];
      const data: Data = { n: 8, state: 'ready' };
      await page.setViewportSize({ width, height: to });
      await install(page, lang, data);
      const s = await openFloor(page);
      const faults: string[] = [];
      for (let height = to; height >= from; height -= 20) {
        await page.setViewportSize({ width, height });
        const m = await measure(page);
        if (m.overflow.shellY || m.overflow.pageY) faults.push(`${width}x${height}: ${m.overflow.shellY || m.overflow.pageY} px`);
        if ((await shapes(page)).length !== 1) faults.push(`${width}x${height}: the layout moved after the measure`);
      }
      expect(faults, `${lang} ${width} px wide, ${from}-${to} px tall`).toEqual([]);
      await expect(s.locator('[data-cell-edit="1"], [data-unit-list] .ucell[data-cell="1"]').first()).toBeVisible();
    });

    // FLOOR-FIT-PHONE-2810: one test for each size. The four states of every size in one test were 24 loads of the screen on the phone
    // project (12 on the tablet, 8 on the computer) against one time limit: 34-38 s of its 60 in the full gate, over it on a busy machine.
    for (const [project, sizes] of Object.entries(SIZES)) {
      for (const size of sizes) {
        test(`${lang} ${sizeName(size)}: loading, an error, no buildings and an empty floor never scroll`, async ({ page }, info) => {
          test.skip(info.project.name !== project, `the ${project} project's size`);
          const data: Data = { n: 4, state: 'ready' };
          await page.setViewportSize(size);
          await install(page, lang, data);
          const s = structure(page);
          for (const state of ['loading', 'error', 'empty', 'no-units'] as const) {
            data.state = state;
            await page.goto('about:blank');
            await page.goto(url('/tenants/structure'));
            if (state === 'loading') await expect(s.locator('sw-state-panel[state="loading"]')).toBeVisible({ timeout: 30_000 });
            if (state === 'error') await expect(s.locator('sw-state-panel[state="error"]')).toBeVisible({ timeout: 30_000 });
            if (state === 'empty') await expect(s.locator('[data-structure-state="no-buildings"]')).toBeVisible({ timeout: 30_000 });
            if (state === 'no-units') {
              await expect(s.locator('[data-structure-picture]')).toBeVisible({ timeout: 30_000 });
              await s.locator('[data-structure-picture] [data-floor="f3"] .fno').click();
              await expect(s.locator('[data-structure-state="no-units"]')).toBeVisible();
            }
            const m = await measure(page);
            keep(`${lang}-${state}-${sizeName(size)}`, m);
            expect.soft(m.overflow, `${lang} ${sizeName(size)} ${state}: nothing scrolls`).toEqual(FITS);
          }
        });
      }
    }
  }
});
