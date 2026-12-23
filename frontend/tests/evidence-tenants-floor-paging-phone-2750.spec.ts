import { test, expect, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installGeneratorMock, url } from './generator-mocks';
import { settle } from './helpers/settle';
import { named, unitTypes } from './helpers/unit-types';

// TENANTS-STRUCTURE-FLOOR-PAGING-PHONE-2750 (docs/changes/TENANTS-STRUCTURE-FLOOR-PAGING-PHONE-2750.md): on a phone the structure
// screen's floor step lists at most 4 apartments a page (two rows of two), with "previous" and "next" keys, so a floor of 5 to 8
// apartments never scrolls the screen - Hebrew and English, at 390x844 (the phone project) and 412x915 (360x640: below). Found by
// TENANTS-EN-LAYOUT-PHONE-2750 (its change note, question 3): the list showed up to 8 apartments (four rows), and a floor of 5 or more
// scrolled the phone's shell. Measured here on the REAL build against a mocked API: nothing scrolls on either page of the list; the
// keys are at least 44 px and say what they do in the page's language; paging keeps the chosen apartment (the unit card stays on it);
// when the key that was pressed turns off (the first or the last page), the focus moves to the first apartment of the page shown,
// never to the document. A tablet and a desktop keep the 8-a-page list (no change there; the tablet pages by 6 since
// TENANTS-STRUCTURE-FLOOR-PAGING-TABLET-2750, whose spec holds it). Invented data only.
// 360x640: measured before this row (the change note, section 1), the floor step there scrolled some 210-230 px with ANY floor - a
// floor of 4 apartments as well - so paging alone could not make it fit. TENANTS-STRUCTURE-FLOOR-STEP-LOW-PHONE-2750 shows the list and
// the card one at a time on a phone lower than about 700 px; its spec (evidence-tenants-floor-step-low-phone-2750.spec.ts) holds that
// size now, the paging there included, so this spec keeps the taller phones.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-tenants-floor-paging-phone-2750.spec.ts --workers=4
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../test-results/tenants-floor-paging-2750');
// UNIT-TYPES-2780: every unit of an answer carries its type and its name, as the server sends them
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(named(body)) });
const NOW = '2027-03-01T08:00:00Z';
const MANAGER = ['tenants.view', 'tenants.manage', 'tenants.structure', 'tenants.configure', 'notices.view'];
const NF = { code: 'not_found', user_message: 'x', retryable: false, correlation_id: 'm', details: {} };
type Lang = 'he' | 'en';
type U = { id: string; label: string; kind: string; cards: number };
type F = { id: string; name: string; level: number; units: U[] };

/** The phone sizes of the acceptance: the phone project's own 390x844 and a large 412x915 (360x640: see above). */
const PHONE_SIZES = [{ width: 390, height: 844 }, { width: 412, height: 915 }] as const;
const FITS = { pageX: 0, pageY: 0, shellX: 0, shellY: 0 };
const sizeName = (s: { width: number; height: number }) => `${s.width}x${s.height}`;
const LABELS: Record<Lang, { prev: string; next: string }> = {
  he: { prev: 'הדירות הקודמות', next: 'הדירות הבאות' },
  en: { prev: 'Previous apartments', next: 'Next apartments' },
};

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

/** The mocked API; `data.n` is read on every request, so a reload serves another floor size. */
async function install(page: Page, lang: Lang, data: { n: number }) {
  const floors = () => floorsOf(data.n);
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
        pager: h('[data-unit-pager]'), card: h('[data-cell-edit]'), copy: h('[data-copy-box]'), who: h('[data-structure-floor] .who') },
    };
  });
}

/** What holds the focus, through the shadow roots: an apartment of the list by its label, a pager key, or the element's name. */
async function focused(page: Page) {
  return page.evaluate(() => {
    let a: Element | null = document.activeElement;
    while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement;
    if (!a) return 'none';
    if (a.hasAttribute('data-cell')) return `cell:${a.getAttribute('data-cell')}`;
    if (a.hasAttribute('data-unit-prev')) return 'prev';
    if (a.hasAttribute('data-unit-next')) return 'next';
    return a.localName;
  });
}

const structure = (page: Page) => page.locator('sw-app tenants-index tenants-structure');
const phone = (project: string) => project === 'mobile';
/** The measurements of a state, one file each (the change note's before / after table reads them). */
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

test.describe('TENANTS-STRUCTURE-FLOOR-PAGING-PHONE-2750 a large floor on the phone pages its apartments instead of scrolling', () => {
  test.describe.configure({ mode: 'parallel' });
  test.beforeAll(() => fs.mkdirSync(OUT, { recursive: true }));

  for (const lang of ['he', 'en'] as const) {
    for (const size of PHONE_SIZES) {
      // a floor of 4: one page, no pager; it fits at 390x844 and 412x915 before this row
      for (const n of [4, 5, 7, 8]) {
        test(`${lang} ${sizeName(size)}: a floor of ${n} apartments on the phone`, async ({ page }, info) => {
          test.skip(!phone(info.project.name), 'the phone only; the tablet and the desktop are checked below');
          const key = `${lang}-${n}-${sizeName(size)}`;
          const data = { n };
          // what scrolls, by state: nothing on 390x844 and 412x915
          const fits = (what: string, m: Awaited<ReturnType<typeof measure>>) => expect.soft(m.overflow, `${key} ${what}: nothing scrolls`).toEqual(FITS);
          await page.setViewportSize(size);
          await install(page, lang, data);
          const s = await openFloor(page);
          const cells = s.locator('[data-unit-list] .ucell');
          const first = await measure(page);
          keep(`${key}-p1`, first);
          fits('page 1', first);
          if (n === 7) await shot(page, `floor-${lang}-${n}-p1-${sizeName(size)}`);
          await expect(cells, `${key}: at most 4 apartments a page`).toHaveCount(Math.min(4, n));
          await expect(cells.first()).toHaveAttribute('data-cell', '1');
          const pager = s.locator('[data-unit-pager]');
          if (n <= 4) {
            await expect(pager, 'one page: no pager').toHaveCount(0);
            return;
          }
          const prev = pager.locator('[data-unit-prev]');
          const next = pager.locator('[data-unit-next]');
          await expect(prev).toHaveAttribute('aria-label', LABELS[lang].prev);
          await expect(next).toHaveAttribute('aria-label', LABELS[lang].next);
          await expect(prev).toBeDisabled();
          for (const key2 of [prev, next]) {
            const box = await key2.boundingBox();
            expect.soft(Math.round(box?.width ?? 0), 'a pager key is at least 44 px wide').toBeGreaterThanOrEqual(44);
            expect.soft(Math.round(box?.height ?? 0), 'a pager key is at least 44 px high').toBeGreaterThanOrEqual(44);
          }
          // "next" by the keyboard: the second page, the chosen apartment stays chosen, the focus goes to the page's first apartment
          await next.focus();
          await page.keyboard.press('Enter');
          await expect(cells).toHaveCount(n - 4);
          await expect(cells.first()).toHaveAttribute('data-cell', '5');
          await expect(next).toBeDisabled();
          await expect(s.locator('[data-cell-edit="1"]'), 'paging keeps the chosen apartment').toBeVisible();
          await expect(s.locator('[data-unit-list] .ucell[aria-current="true"]')).toHaveCount(0);
          expect(await focused(page), 'the pressed key turned off: the focus moves to the first apartment shown').toBe('cell:5');
          const second = await measure(page);
          keep(`${key}-p2`, second);
          fits('page 2', second);
          if (n === 7) await shot(page, `floor-${lang}-${n}-p2-${sizeName(size)}`);
          // an apartment of the second page is chosen there; "previous" keeps it chosen, and coming back shows it marked
          const last = String(n);
          await s.locator(`[data-unit-list] .ucell[data-cell="${last}"]`).click();
          await expect(s.locator(`[data-cell-edit="${last}"]`)).toBeVisible();
          await expect(cells, 'choosing an apartment keeps its page').toHaveCount(n - 4);
          await prev.focus();
          await page.keyboard.press('Enter');
          await expect(cells).toHaveCount(4);
          await expect(s.locator(`[data-cell-edit="${last}"]`), 'paging back keeps the chosen apartment').toBeVisible();
          expect(await focused(page), 'the pressed key turned off: the focus moves to the first apartment shown').toBe('cell:1');
          await next.click();
          await expect(s.locator('[data-unit-list] .ucell[aria-current="true"]')).toHaveAttribute('data-cell', last);
          fits(`page 2 with apartment ${last} chosen`, await measure(page));
        });
      }
    }

    for (const n of [5, 8]) {
      test(`${lang}: the tablet and the desktop keep a floor of ${n} apartments on one page`, async ({ page }, info) => {
        test.skip(phone(info.project.name), 'the tablet and the desktop only');
        // TENANTS-STRUCTURE-FLOOR-PAGING-TABLET-2750: the tablet pages by 6 now (a floor of 8 scrolled it 8 px); its spec holds that
        test.skip(n > 6 && info.project.name === 'tablet', 'the tablet pages a floor of 7 or more: evidence-tenants-floor-paging-tablet-2750.spec.ts');
        await install(page, lang, { n });
        const s = await openFloor(page);
        await expect(s.locator('[data-unit-list] .ucell'), `${n} apartments on one page`).toHaveCount(n);
        await expect(s.locator('[data-unit-pager]'), 'one page: no pager').toHaveCount(0);
        keep(`${lang}-${n}-${info.project.name}`, await measure(page));
        if (n === 8) await shot(page, `floor-${lang}-${n}-${info.project.name}`);
      });
    }
  }
});
