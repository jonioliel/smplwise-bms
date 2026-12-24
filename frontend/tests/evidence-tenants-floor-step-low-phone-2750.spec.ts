import { test, expect, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installGeneratorMock, url } from './generator-mocks';
import { settle } from './helpers/settle';
import { named, unitTypes } from './helpers/unit-types';

// TENANTS-STRUCTURE-FLOOR-STEP-LOW-PHONE-2750 (docs/changes/TENANTS-STRUCTURE-FLOOR-STEP-LOW-PHONE-2750.md): on a phone lower than
// about 700 px (360x640) the structure screen's floor step shows the apartment list and the chosen apartment's card one at a time -
// choosing an apartment opens its card in the list's place, and a back key (at least 44 px, named in the page's language) returns to
// the same page of the list with the same apartment chosen and focused. Found by TENANTS-STRUCTURE-FLOOR-PAGING-PHONE-2750 (its change
// note, section 1 and question 1a): at 360x640 the step scrolled 207 px (English) and 226 px (Hebrew) with ANY floor, a floor of 4
// apartments as well - the list and the card together are taller than the short phone's shell. Measured here on the REAL build against
// a mocked API: nothing scrolls in the list or in the card, on either page of a paged floor, in Hebrew and in English; the stepper's
// "one fewer" asks its question in the card's place too. Taller phones (390x844, 412x915), the tablet and the desktop keep the list and
// the card together, with no back key. Invented data only.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-tenants-floor-step-low-phone-2750.spec.ts --workers=2
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../test-results/tenants-floor-step-low-2750');
// UNIT-TYPES-2780: every unit of an answer carries its type and its name, as the server sends them
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(named(body)) });
const NOW = '2027-03-01T08:00:00Z';
const MANAGER = ['tenants.view', 'tenants.manage', 'tenants.structure', 'tenants.configure', 'notices.view'];
const NF = { code: 'not_found', user_message: 'x', retryable: false, correlation_id: 'm', details: {} };
type Lang = 'he' | 'en';
type U = { id: string; label: string; kind: string; cards: number };
type F = { id: string; name: string; level: number; units: U[] };

/** The short phone of the acceptance, and the taller phones that keep the list and the card together. */
const LOW = { width: 360, height: 640 } as const;
const TALL = [{ width: 390, height: 844 }, { width: 412, height: 915 }] as const;
const FITS = { pageX: 0, pageY: 0, shellX: 0, shellY: 0 };
const sizeName = (s: { width: number; height: number }) => `${s.width}x${s.height}`;
/** The back key's accessible name: back to the floor (its visible text is the floor's name). */
const BACK: Record<Lang, string> = { he: 'חזרה אל קומה 1', en: 'Back to קומה 1' };

/** Three floors, as the neighbouring specs: the ground floor (parking, a storeroom), floor 1 with `n` apartments, floor 2 with two. */
function floorsOf(n: number): F[] {
  return [
    { id: 'f0', name: 'קרקע', level: 0, units: [{ id: 'p1', label: 'ח1', kind: 'parking', cards: 0 }, { id: 'p2', label: 'ח2', kind: 'parking', cards: 0 },
      { id: 's1', label: 'מ1', kind: 'storage', cards: 0 }] },
    { id: 'f1', name: 'קומה 1', level: 1, units: Array.from({ length: n }, (_, i) => ({ id: `a${i + 1}`, label: String(i + 1), kind: 'apartment', cards: i < 2 ? 2 - i : 0 })) },
    { id: 'f2', name: 'קומה 2', level: 2, units: [{ id: 'b1u', label: '21', kind: 'apartment', cards: 1 }, { id: 'b2u', label: '22', kind: 'apartment', cards: 0 }] },
  ];
}

function editor(floors: F[]) {
  return {
    building_id: 'b1', building_name: 'בניין הדקל', site_kind: 'residential', revision: 'r1', can_edit: true, can_manage: true,
    units: floors.reduce((n, f) => n + f.units.length, 0), cards: floors.reduce((n, f) => n + f.units.reduce((m, u) => m + u.cards, 0), 0),
    floors: floors.map((f) => ({ id: f.id, name: f.name, level: f.level, cards: f.units.reduce((m, u) => m + u.cards, 0), removable: false, units: f.units.map((u) => ({ ...u, revision: 1, floor_id: f.id, entrance: '',
      sort_order: 0, state: u.cards ? 'occupied' : 'empty', area_centi: null })) })),
    limits: { per_floor: 60, add_floors: 100, level_min: -10, level_max: 200, label_max: 40, import_bytes: 983040, import_rows: 5000 },
  };
}

function summary(floors: F[]) {
  return {
    kind: 'residential',
    buildings: [{ id: 'b1', name: 'בניין הדקל', site_id: 's1', site_name: 'אתר לדוגמה', kind: 'residential', floors: floors.length,
      units: floors.reduce((n, f) => n + f.units.length, 0), cards: 4, committee: false, can_manage: true, sees_phones: false }],
    can: { view: true, manage: true, structure: true, phones: false, file: false, file_export: false, reveal: false, messages_send: false, messages_urgent: false,
      receipts: false, inbox: false, inbox_committee: false, payments_view: false, payments_manage: false, committee: false, configure: true },
  };
}

/** The mocked API (reads only: a write answers 404, so nothing in this spec changes the structure). */
async function install(page: Page, lang: Lang, n: number) {
  const floors = () => floorsOf(n);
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
    if (p === 'tenants/summary') return json(route, summary(floors()));
    if (p === 'tenants/unit-types') return json(route, unitTypes());
    if (p === 'tenants/buildings/b1/structure/editor') return json(route, editor(floors()));
    if (p === 'tenants/buildings/b1/structure') return json(route, { building_id: 'b1', revision: 'r1', floors: editor(floors()).floors });
    return json(route, NF, 404);
  });
}

/** How far the page and the shell's scroller overflow, both ways (0 = they fit; the control-screen rule), with the floor step's parts. */
async function measure(page: Page) {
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
    const root = find(document)?.shadowRoot;
    const h = (sel: string) => Math.round((root?.querySelector(sel) as HTMLElement | null)?.getBoundingClientRect().height ?? -1);
    return {
      overflow: { pageX: doc.scrollWidth - doc.clientWidth, pageY: doc.scrollHeight - doc.clientHeight,
        shellX: main ? main.scrollWidth - main.clientWidth : 0, shellY: main ? main.scrollHeight - main.clientHeight : 0 },
      parts: { main: main?.clientHeight ?? -1, top: h('.top'), steps: h('.steps'), floor: h('[data-structure-floor]'), list: h('[data-unit-list]'),
        pager: h('[data-unit-pager]'), back: h('[data-unit-back]'), card: h('[data-cell-edit]'), ask: h('[data-ask]'), copy: h('[data-copy-box]'),
        who: h('[data-structure-floor] .who') },
    };
  });
}

/** What holds the focus, through the shadow roots: an apartment of the list by its label, the back key, a pager key, or the element's name. */
async function focused(page: Page) {
  return page.evaluate(() => {
    let a: Element | null = document.activeElement;
    while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement;
    if (!a) return 'none';
    if (a.hasAttribute('data-cell')) return `cell:${a.getAttribute('data-cell')}`;
    if (a.hasAttribute('data-unit-back')) return 'back';
    if (a.hasAttribute('data-unit-prev')) return 'prev';
    if (a.hasAttribute('data-unit-next')) return 'next';
    return a.localName;
  });
}

const structure = (page: Page) => page.locator('sw-app tenants-index tenants-structure');
const phone = (project: string) => project === 'mobile';
/** The measurements of a state, one file each (the change note's tables read them). */
function keep(key: string, value: unknown) {
  fs.writeFileSync(path.join(OUT, `measure-${key}.json`), JSON.stringify(value));
}
async function shot(page: Page, name: string) {
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
}
/** The structure screen with apartment 1 of floor 1 picked in the building's picture (a phone moves to the floor step). */
async function openFloor(page: Page) {
  await page.goto(url('/tenants/structure'));
  const s = structure(page);
  await expect(s.locator('[data-structure-picture]')).toBeVisible({ timeout: 30_000 });
  await s.locator('[data-structure-picture] [data-unit="a1"]').click();
  await expect(s.locator('[data-cell-edit="1"]')).toBeVisible();
  return s;
}

test.describe('TENANTS-STRUCTURE-FLOOR-STEP-LOW-PHONE-2750 on a low phone the floor step shows the list and the card one at a time', () => {
  test.describe.configure({ mode: 'parallel' });
  test.beforeAll(() => fs.mkdirSync(OUT, { recursive: true }));

  for (const lang of ['he', 'en'] as const) {
    // a floor of 4 (one page) and of 7 (two pages of the phone's list)
    for (const n of [4, 7]) {
      test(`${lang} 360x640: a floor of ${n} - the card in the list's place, back to the same page and choice, nothing scrolls`, async ({ page }, info) => {
        test.skip(!phone(info.project.name), 'the phone only; the taller phones, the tablet and the desktop are checked below');
        const key = `${lang}-${n}-${sizeName(LOW)}`;
        await page.setViewportSize(LOW);
        await install(page, lang, n);
        const s = await openFloor(page);
        const list = s.locator('[data-unit-list]');
        const cells = s.locator('[data-unit-list] .ucell');
        const back = s.locator('[data-unit-back]');
        // the apartment picked in the building's picture: its card, in the list's place, with the back key focused
        await expect(list, `${key}: the card replaces the list`).toHaveCount(0);
        await expect(back).toBeVisible();
        await expect(back).toHaveAttribute('aria-label', BACK[lang]);
        await expect(back, 'the back key shows the floor it returns to').toContainText('קומה 1');
        const box = await back.boundingBox();
        expect.soft(Math.round(box?.width ?? 0), 'the back key is at least 44 px wide').toBeGreaterThanOrEqual(44);
        expect.soft(Math.round(box?.height ?? 0), 'the back key is at least 44 px high').toBeGreaterThanOrEqual(44);
        expect(await focused(page), 'the card opened: the focus is on its back key').toBe('back');
        await expect(s.locator('[data-copy-box]'), 'the card alone: the copy box stays with the list').toHaveCount(0);
        const card = await measure(page);
        keep(`${key}-card1`, card);
        expect.soft(card.overflow, `${key} the card of apartment 1: nothing scrolls`).toEqual(FITS);
        await shot(page, `card-${lang}-${n}-1-${sizeName(LOW)}`);
        // back, by the keyboard: the list on the same page, apartment 1 still chosen and focused, no card
        await page.keyboard.press('Enter');
        await expect(cells).toHaveCount(Math.min(4, n));
        await expect(s.locator('[data-cell-edit]'), 'the list alone').toHaveCount(0);
        await expect(back).toHaveCount(0);
        await expect(s.locator('[data-unit-list] .ucell[aria-current="true"]')).toHaveAttribute('data-cell', '1');
        expect(await focused(page), 'back: the focus is on the chosen apartment').toBe('cell:1');
        await expect(s.locator('[data-copy-box]'), 'the copy box stays with the list').toBeVisible();
        const first = await measure(page);
        keep(`${key}-list1`, first);
        expect.soft(first.overflow, `${key} the list, page 1: nothing scrolls`).toEqual(FITS);
        await shot(page, `list-${lang}-${n}-p1-${sizeName(LOW)}`);
        // a tap on another apartment of the page opens its card
        await s.locator('[data-unit-list] .ucell[data-cell="2"]').click();
        await expect(s.locator('[data-cell-edit="2"]')).toBeVisible();
        await expect(list).toHaveCount(0);
        expect(await focused(page), 'the card opened from the list: the focus is on its back key').toBe('back');
        expect.soft((await measure(page)).overflow, `${key} the card of apartment 2: nothing scrolls`).toEqual(FITS);
        await back.click();
        await expect(s.locator('[data-unit-list] .ucell[aria-current="true"]')).toHaveAttribute('data-cell', '2');
        expect(await focused(page), 'back: the focus is on the chosen apartment').toBe('cell:2');
        if (n <= 4) {
          await expect(s.locator('[data-unit-pager]'), 'one page: no pager').toHaveCount(0);
          return;
        }
        // the second page: an apartment there opens its card; back returns to the second page with it chosen
        await s.locator('[data-unit-next]').click();
        await expect(cells.first()).toHaveAttribute('data-cell', '5');
        const second = await measure(page);
        keep(`${key}-list2`, second);
        expect.soft(second.overflow, `${key} the list, page 2: nothing scrolls`).toEqual(FITS);
        await shot(page, `list-${lang}-${n}-p2-${sizeName(LOW)}`);
        await s.locator('[data-unit-list] .ucell[data-cell="6"]').click();
        await expect(s.locator('[data-cell-edit="6"]')).toBeVisible();
        await expect(list).toHaveCount(0);
        expect(await focused(page)).toBe('back');
        const card6 = await measure(page);
        keep(`${key}-card6`, card6);
        expect.soft(card6.overflow, `${key} the card of apartment 6: nothing scrolls`).toEqual(FITS);
        await shot(page, `card-${lang}-${n}-6-${sizeName(LOW)}`);
        await back.click();
        await expect(cells.first(), 'back returns to the same page').toHaveAttribute('data-cell', '5');
        await expect(s.locator('[data-unit-list] .ucell[aria-current="true"]'), 'back keeps the choice').toHaveAttribute('data-cell', '6');
        expect(await focused(page)).toBe('cell:6');
        // the stepper's "one fewer" asks about the last apartment - in the card's place too; back returns to the list and drops the question
        await s.locator('[data-stepper="floor"] [data-less]').click();
        await expect(s.locator('[data-ask="drop"]')).toBeVisible();
        await expect(list).toHaveCount(0);
        await expect(back).toBeVisible();
        const ask = await measure(page);
        keep(`${key}-ask`, ask);
        expect.soft(ask.overflow, `${key} the question of "one fewer": nothing scrolls`).toEqual(FITS);
        await shot(page, `ask-${lang}-${n}-${sizeName(LOW)}`);
        await back.click();
        await expect(s.locator('[data-ask]')).toHaveCount(0);
        await expect(s.locator('[data-unit-list] .ucell[aria-current="true"]')).toHaveAttribute('data-cell', String(n));
        expect(await focused(page)).toBe(`cell:${n}`);
      });
    }

    for (const size of TALL) {
      test(`${lang} ${sizeName(size)}: a taller phone keeps the list and the card together`, async ({ page }, info) => {
        test.skip(!phone(info.project.name), 'the phone only');
        await page.setViewportSize(size);
        await install(page, lang, 7);
        const s = await openFloor(page);
        await expect(s.locator('[data-unit-list] .ucell')).toHaveCount(4);
        await expect(s.locator('[data-unit-back]'), 'no back key').toHaveCount(0);
        await expect(s.locator('[data-copy-box]')).toBeVisible();
        const m = await measure(page);
        keep(`${lang}-7-${sizeName(size)}`, m);
        expect.soft(m.overflow, `${lang} ${sizeName(size)}: nothing scrolls`).toEqual(FITS);
        await shot(page, `floor-${lang}-7-${sizeName(size)}`);
      });
    }

    test(`${lang}: the tablet and the desktop keep the list and the card together`, async ({ page }, info) => {
      test.skip(phone(info.project.name), 'the tablet and the desktop only');
      await install(page, lang, 4);
      const s = await openFloor(page);
      await expect(s.locator('[data-unit-list] .ucell')).toHaveCount(4);
      await expect(s.locator('[data-unit-back]'), 'no back key').toHaveCount(0);
      const m = await measure(page);
      keep(`${lang}-4-${info.project.name}`, m);
      expect.soft(m.overflow, `${lang} ${info.project.name}: nothing scrolls`).toEqual(FITS);
      await shot(page, `floor-${lang}-4-${info.project.name}`);
    });
  }
});
