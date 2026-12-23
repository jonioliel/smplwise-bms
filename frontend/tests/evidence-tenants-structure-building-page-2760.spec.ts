import { test, expect, type Locator, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installGeneratorMock, url } from './generator-mocks';
import { settle } from './helpers/settle';
import { named, unitTypes } from './helpers/unit-types';
import { sizeTold, watchPainted } from './helpers/window-size';

// TENANTS-STRUCTURE-BUILDING-PAGE-BY-HEIGHT-2760 and TENANTS-STRUCTURE-QUICKSTART-SHORTER-2760
// (docs/changes/TENANTS-STRUCTURE-BUILDING-PAGE-BY-HEIGHT-2760.md), on the REAL build against a mocked API, Hebrew and English.
// 1. The structure screen's building picture paged its floors by a fixed count of ten: a tall building scrolled the shell (360x640: 173 /
//    210 px; 1280x600: 72 px; long floor names up to 548 px) and left a tall screen half empty. It pages by the height it is given now,
//    measured by the same fit as the floor step's list (TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750). Buildings of 1, 3 and 40 floors, and
//    of 40 with long names: every page of the picture fits, every floor is on exactly one page, no page has a single floor, the chosen
//    floor stays on the page shown when the window changes its size, and the layout holds still.
// 2. The quick start scrolled 1280x600 by 8 px (one panel at a time) and 360x640 by 121 / 123 px: it fits every size now, every text
//    whole and every key at least as large as before. A phone too low for all of it shows its two parts one at a time.
// The owner's rule: a control screen never scrolls, either way. Invented data only.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-tenants-structure-building-page-2760.spec.ts --workers=1
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../test-results/tenants-structure-building-page-2760');
// UNIT-TYPES-2780: every unit of an answer carries its type and its name, as the server sends them
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(named(body)) });
const NOW = '2027-03-01T08:00:00Z';
const MANAGER = ['tenants.view', 'tenants.manage', 'tenants.structure', 'tenants.configure', 'notices.view'];
const NF = { code: 'not_found', user_message: 'x', retryable: false, correlation_id: 'm', details: {} };
type Lang = 'he' | 'en';
type Size = { width: number; height: number };
type U = { id: string; label: string; kind: string; cards: number };
type F = { id: string; name: string; level: number; units: U[] };
/** What the mock serves: how many floors, long names or short, whether the user may edit, the ground floor's spaces, how many buildings, the floors
 * another user has added meanwhile (the next write is refused as moved, and the screen loads the building again). */
type Data = { n: number; long: boolean; edit: boolean; spaces?: number; buildings?: number; meanwhile?: number };

/** The sizes of the row, each on the project whose device it is (the phone project emulates a touch phone). */
const SIZES: Record<string, Size[]> = {
  mobile: [{ width: 390, height: 844 }, { width: 360, height: 640 }],
  tablet: [{ width: 768, height: 1024 }, { width: 1024, height: 768 }],
  desktop: [{ width: 1280, height: 600 }, { width: 1280, height: 720 }, { width: 1440, height: 900 }],
};
/** The window turned lower in the resize tests, per project: from, to. */
const LOWER: Record<string, [Size, Size]> = {
  mobile: [{ width: 390, height: 844 }, { width: 360, height: 640 }],
  tablet: [{ width: 768, height: 1024 }, { width: 768, height: 640 }],
  desktop: [{ width: 1440, height: 900 }, { width: 1280, height: 720 }],
};
const BUILDINGS: { n: number; long: boolean; name: string }[] = [{ n: 1, long: false, name: '1' }, { n: 3, long: false, name: '3' }, { n: 40, long: false, name: '40' },
  { n: 40, long: true, name: '40-long' }];
const FITS = { pageX: 0, pageY: 0, shellX: 0, shellY: 0 };
const sizeName = (s: Size) => `${s.width}x${s.height}`;

/**
 * `n` floors from the ground up: the ground floor parks cars (24 spaces under a tall building: several rows, or `spaces`), shops on the first two of a
 * tall building, four apartments on the others; `long`: every third floor and one apartment of each floor with a long name.
 */
function floorsOf(d: Data): F[] {
  const tall = d.n > 10;
  return Array.from({ length: d.n }, (_, level) => {
    const [kind, count] = level === 0 ? (['parking', d.spaces ?? (tall ? 24 : 3)] as const) : tall && level <= 2 ? (['shop', 8] as const) : (['apartment', 4] as const);
    return {
      id: `f${level}`, level, name: level === 0 ? 'קרקע' : d.long && level % 3 === 0 ? `קומת מגורים ומשרדים משותפת ${level}` : `קומה ${level}`,
      units: Array.from({ length: count }, (_u, i) => ({ id: `u${level}-${i}`, label: d.long && i === 1 ? `דירת הגן של האגף המזרחי ${level}${i + 1}` : `${level}${i + 1}`, kind,
        cards: i === 0 ? 1 : 0 })),
    };
  });
}
const buildingName = (d: Data) => (d.long ? 'מגדלי הדקל והארז, הבניין הצפוני שליד הפארק' : 'בניין הדקל');

function editor(d: Data) {
  const floors = floorsOf(d);
  return {
    building_id: 'b1', building_name: buildingName(d), site_kind: 'residential', revision: 'r1', can_edit: d.edit, can_manage: d.edit,
    units: floors.reduce((n, f) => n + f.units.length, 0), cards: floors.length,
    floors: floors.map((f) => ({ id: f.id, name: f.name, level: f.level, cards: f.units.reduce((m, u) => m + u.cards, 0), removable: !f.units.length, units: f.units.map((u) => ({ ...u, revision: 1, floor_id: f.id,
      entrance: '', sort_order: 0, state: u.cards ? 'occupied' : 'empty', area_centi: null })) })),
    limits: { per_floor: 60, add_floors: 100, level_min: -10, level_max: 200, label_max: 40, import_bytes: 983040, import_rows: 5000 },
  };
}

/** The quick start's dry run: one more apartment on every floor above the ground (nothing is stored). */
function dryRun(d: Data) {
  const floors = floorsOf(d).map((f) => ({ floor_id: f.id, level: f.level, name: f.name, new: false, units: [
    ...f.units.map((u) => ({ id: u.id, label: u.label, kind: u.kind, cards: u.cards, action: 'keep', from_label: u.label, from_kind: u.kind })),
    ...(f.level > 0 ? [{ id: null, label: `${f.level}9`, kind: 'apartment', cards: 0, action: 'create', from_label: null, from_kind: null }] : [])] }));
  return { applied: false, revision: 'r1', plan: 'plan-1', floors,
    totals: { floors_added: 0, created: d.n - 1, changed: 0, renamed: 0, removed: 0, blocked: 1, units_after: floors.reduce((n, f) => n + f.units.length, 0) } };
}

function summary(d: Data) {
  return {
    kind: 'residential',
    buildings: Array.from({ length: d.buildings ?? 1 }, (_, i) => ({ id: `b${i + 1}`, name: i ? `בניין ${i + 1}` : buildingName(d), site_id: 's1', site_name: 'אתר לדוגמה',
      kind: 'residential', floors: d.n, units: 4 * d.n, cards: d.n, committee: false, can_manage: true, sees_phones: false })),
    can: { view: true, manage: true, structure: true, phones: false, file: false, file_export: false, reveal: false, messages_send: false, messages_urgent: false,
      receipts: false, inbox: false, inbox_committee: false, payments_view: false, payments_manage: false, committee: false, configure: true },
  };
}

/** The mocked API; `data` is read on every request, so the next load serves another building (an added floor is one floor more). */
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
    if (p === 'tenants/summary') return json(route, summary(data));
    if (p === 'tenants/unit-types') return json(route, unitTypes());
    if (p === 'tenants/buildings/b1/structure/editor') return json(route, editor(data));
    if (p === 'tenants/buildings/b1/structure/wizard') return json(route, dryRun(data));
    if (p === 'tenants/buildings/b1/floors' && route.request().method() === 'POST') {
      if (data.meanwhile) {
        data.n += data.meanwhile;
        data.meanwhile = 0;
        return json(route, { code: 'tenants_structure_moved', user_message: 'השתנה', retryable: false, correlation_id: 'm', details: {} }, 409);
      }
      data.n += 1;
      return json(route, { floor: { id: `f${data.n - 1}`, name: `קומה ${data.n - 1}`, level: data.n - 1 }, structure: editor(data) }, 201);
    }
    return json(route, NF, 404);
  });
}

/**
 * The structure screen as drawn, read once the browser has told it the size it has now (on a slow machine that is frames after the window
 * changed, all of them alike) and its layout has stood still for six frames (a font may still load): how far the page and the shell's scroller overflow, the picture's
 * page (its floors, the height kept for them, the page keys) and the panels' heights. `still`: it did stand still within two seconds.
 */
async function read(page: Page) {
  await sizeTold(page);
  await settle(page);
  return page.evaluate(async () => {
    const find = (r: Document | ShadowRoot): HTMLElement | null => {
      const hit = r.querySelector<HTMLElement>('tenants-structure');
      if (hit) return hit;
      for (const el of r.querySelectorAll('*')) {
        const deep = el.shadowRoot ? find(el.shadowRoot) : null;
        if (deep) return deep;
      }
      return null;
    };
    const now = () => {
      const doc = document.scrollingElement as HTMLElement;
      const main = document.querySelector('sw-app')?.shadowRoot?.querySelector('main') as HTMLElement;
      const host = find(document);
      const root = host?.shadowRoot;
      const pic = root?.querySelector('tenants-structure-picture')?.shadowRoot;
      const rect = (e: Element | null | undefined) => (e && e.getClientRects().length ? e.getBoundingClientRect() : null);
      const h = (e: Element | null | undefined) => Math.round(rect(e)?.height ?? -1);
      const keys = [...(pic?.querySelectorAll('[data-floors-pager] button') ?? [])].map((b) => rect(b));
      return {
        overflow: { pageX: doc.scrollWidth - doc.clientWidth, pageY: doc.scrollHeight - doc.clientHeight, shellX: main.scrollWidth - main.clientWidth,
          shellY: main.scrollHeight - main.clientHeight },
        main: main.clientHeight,
        oneByOne: !!host?.hasAttribute('data-fit-steps'),
        panels: { wizard: h(root?.querySelector('[data-structure-wizard]')), building: h(root?.querySelector('[data-structure-building]')),
          floor: h(root?.querySelector('[data-structure-floor]')) },
        /** the picture's page: the floors on screen (from the top), the chosen one, the height kept for the floors, the page keys */
        floors: [...(pic?.querySelectorAll<HTMLElement>('.fl') ?? [])].filter((e) => rect(e)).map((e) => e.dataset.floor ?? ''),
        chosen: pic?.querySelector<HTMLElement>('.fl[data-cur]')?.dataset.floor ?? '',
        kept: h(pic?.querySelector('[data-floors]')),
        place: (pic?.querySelector('[data-floors-pager] [role="status"]')?.textContent ?? '').trim(),
        keyTop: Math.round(keys[0]?.top ?? -1),
        keyHeights: keys.map((r) => Math.round(r?.height ?? -1)),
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

const structure = (page: Page) => page.locator('sw-app tenants-index tenants-structure');
const picture = (s: Locator) => s.locator('[data-structure-picture]');
const pagerDown = (s: Locator) => s.locator('[data-floors-pager] button').last();
/** The measurements of a state, one file each (the change note's tables read them). */
function keep(key: string, value: unknown) {
  fs.writeFileSync(path.join(OUT, `measure-${key}.json`), JSON.stringify(value));
}
async function shot(page: Page, name: string) {
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
}
/** The structure screen, loaded afresh. */
async function open(page: Page) {
  await page.goto('about:blank');
  await page.goto(url('/tenants/structure'));
  const s = structure(page);
  await expect(s.locator('[data-structure-building]')).toBeAttached({ timeout: 30_000 });
  await read(page);
  return s;
}
/** The panel of a step: chosen with the steps where the panels stand one at a time; side by side it is on screen already. */
async function step(page: Page, s: Locator, name: 'wizard' | 'building' | 'floor') {
  await read(page);
  const key = s.locator(`[data-structure-steps] [data-step-key="${name}"]`);
  if (await key.isVisible()) await key.click();
  await settle(page);
  await expect(s.locator(`[data-structure-${name}]`)).toBeVisible();
}
/** What holds the focus, through the shadow roots: a floor of the picture, or the element's own hooks (those of the component around a key). */
async function focused(page: Page) {
  return page.evaluate(() => {
    let a: Element | null = document.activeElement;
    while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement;
    if (!a || a === document.body) return 'none';
    if (a.classList.contains('fno')) return `floor:${a.closest('.fl')?.getAttribute('data-floor')}`;
    const root = a.getRootNode();
    const own = (e: Element | null) => e?.getAttributeNames().filter((n) => n.startsWith('data-') && !n.startsWith('data-sw-')).join(',') ?? '';
    return own(a) || (root instanceof ShadowRoot && own(root.host)) || a.localName;
  });
}

/**
 * The quick start as drawn: every text of it whole (inside its key, and not cut by a box that clips), the controls on screen, and the
 * height of its lowest key (its buttons and steppers; the choices of a segmented control are the design system's).
 */
async function quickStart(s: Locator) {
  return s.locator('[data-structure-wizard]').evaluate((panel) => {
    const faults: string[] = [];
    const controls: string[] = [];
    let lowest = 999;
    const up = (e: Element): Element | null => e.assignedSlot ?? e.parentElement ?? ((e.getRootNode() as ShadowRoot).host ?? null);
    const text = (n: Node) => {
      const el = n.parentElement;
      const words = (n.textContent ?? '').trim();
      if (!words || !el || !el.getClientRects().length || ['style', 'option', 'select'].includes(el.localName)) return;
      const range = document.createRange();
      range.selectNodeContents(n);
      const r = range.getBoundingClientRect();
      for (let a: Element | null = el; a && a !== panel.parentElement; a = up(a)) {
        const b = a.getBoundingClientRect();
        const holds = a.localName === 'button' || a === panel || getComputedStyle(a).overflowX !== 'visible';
        if (holds && b.width && (r.left < b.left - 1 || r.right > b.right + 1 || r.top < b.top - 2 || r.bottom > b.bottom + 2)) faults.push(`"${words}" leaves its ${a.localName}`);
      }
    };
    const visit = (n: Node) => {
      if (n.nodeType === Node.TEXT_NODE) return text(n);
      if (n instanceof Element) {
        if (n.localName === 'style') return;
        const shown = n.getClientRects().length > 0;
        for (const c of ['data-add-floor', 'data-numbering', 'data-ground', 'data-wizard-preview', 'data-wizard-apply']) if (shown && n.hasAttribute(c)) controls.push(c);
        if (shown && n.hasAttribute('data-stepper')) controls.push(`stepper:${n.getAttribute('data-stepper')}`);
        const root = n.getRootNode();
        const choice = root instanceof ShadowRoot && root.host.localName === 'sw-segmented';
        if (shown && n.localName === 'button' && !choice) lowest = Math.min(lowest, Math.round(n.getBoundingClientRect().height));
        if (n.shadowRoot) visit(n.shadowRoot);
      }
      n.childNodes.forEach(visit);
    };
    visit(panel);
    return { faults, controls, lowest };
  });
}
const CONTROLS = ['data-add-floor', 'data-ground', 'data-numbering', 'data-wizard-apply', 'data-wizard-preview', 'stepper:per', 'stepper:top'];

test.describe('TENANTS-STRUCTURE-BUILDING-PAGE-BY-HEIGHT-2760 the building picture pages by the height it has; the quick start fits', () => {
  test.describe.configure({ mode: 'parallel' });
  test.beforeAll(() => fs.mkdirSync(OUT, { recursive: true }));

  for (const lang of ['he', 'en'] as const) {
    for (const [project, sizes] of Object.entries(SIZES)) {
      for (const size of sizes) {
        test(`${lang} ${sizeName(size)}: buildings of 1, 3 and 40 floors never scroll - every page of the picture, long names too`, async ({ page }, info) => {
          test.skip(info.project.name !== project, `the ${project} project's size`);
          test.setTimeout(120_000);
          const data: Data = { n: 1, long: false, edit: true };
          await page.setViewportSize(size);
          await install(page, lang, data);
          for (const b of BUILDINGS) {
            Object.assign(data, { n: b.n, long: b.long });
            const key = `${lang}-${b.name}-${sizeName(size)}`;
            const s = await open(page);
            await step(page, s, 'building');
            const first = await read(page);
            keep(`${key}-building`, first);
            await shot(page, `building-${key}`);
            expect.soft(first.still, `${key}: the layout holds still once measured`).toBe(true);
            expect.soft(first.overflow, `${key}: nothing scrolls`).toEqual(FITS);
            expect.soft(first.chosen, `${key}: the chosen floor (the top one) is on the page`).toBe(`f${b.n - 1}`);
            // page by page to the ground: each fits, and the keys and the height kept for the floors never move
            const pages = [first.floors];
            while (pages.length < 40 && (await pagerDown(s).count()) && (await pagerDown(s).isEnabled())) {
              await pagerDown(s).click();
              const next = await read(page);
              expect.soft(next.overflow, `${key} page ${pages.length + 1}: nothing scrolls`).toEqual(FITS);
              expect.soft(next.kept, `${key} page ${pages.length + 1}: the floors keep their height`).toBe(first.kept);
              expect.soft(next.keyTop, `${key} page ${pages.length + 1}: the page keys do not move`).toBe(first.keyTop);
              pages.push(next.floors);
            }
            expect.soft(pages.flat(), `${key}: every floor is on one page, from the roof down`).toEqual(Array.from({ length: b.n }, (_, i) => `f${b.n - 1 - i}`));
            // a phone's page has no room for another floor beside the car park (four lines of spaces): it may stand alone, and nothing else
            const alone = pages.filter((p) => p.length === 1 && b.n > 1 && !(project === 'mobile' && p[0] === 'f0'));
            expect.soft(alone, `${key}: no page with one floor`).toEqual([]);
            if (b.n <= 3) expect.soft(pages.length, `${key}: a low building is one page, without page keys`).toBe(1);
            // the page keys stay as high as they were: a phone 36 px, a mouse the small control
            for (const k of first.keyHeights) expect.soft(k, `${key}: a page key's height`).toBeGreaterThanOrEqual(project === 'mobile' ? 36 : 26);
          }
        });

        test(`${lang} ${sizeName(size)}: the quick start fits without scrolling, every text whole, every key in reach`, async ({ page }, info) => {
          test.skip(info.project.name !== project, `the ${project} project's size`);
          test.setTimeout(120_000);
          const data: Data = { n: 1, long: false, edit: true };
          await page.setViewportSize(size);
          await install(page, lang, data);
          for (const b of BUILDINGS) {
            Object.assign(data, { n: b.n, long: b.long });
            const key = `${lang}-${b.name}-${sizeName(size)}`;
            const s = await open(page);
            await step(page, s, 'wizard');
            const seen: string[] = [];
            const look = async (what: string) => {
              const m = await read(page);
              keep(`${key}-quick-${what}`, m);
              expect.soft(m.overflow, `${key} quick start, ${what}: nothing scrolls`).toEqual(FITS);
              expect.soft(m.still, `${key} quick start, ${what}: the layout holds still`).toBe(true);
              const q = await quickStart(s);
              expect.soft(q.faults, `${key} quick start, ${what}: every text is whole`).toEqual([]);
              // no key was made smaller for it: a phone's 44 px, a mouse's 28 px, as before
              expect.soft(q.lowest, `${key} quick start, ${what}: the lowest key`).toBeGreaterThanOrEqual(project === 'mobile' ? 44 : 28);
              seen.push(...q.controls);
            };
            await look('all');
            await shot(page, `quick-${key}`);
            const next = s.locator('[data-wiz-next]');
            const parts = (await next.count()) > 0;
            if (project !== 'mobile') expect.soft(parts, `${key}: a computer and a tablet show the whole quick start at once`).toBe(false);
            if (parts) {
              await next.click();
              await settle(page);
              await look('part2');
              await shot(page, `quick2-${key}`);
            }
            // the numbering's example is one more text: chosen, nothing scrolls either
            await s.locator('[data-numbering] button').nth(1).click();
            await settle(page);
            await look('example');
            expect.soft([...new Set(seen)].sort(), `${key}: every control of the quick start has been on screen`).toEqual(CONTROLS);
            const back = s.locator('[data-wiz-back]');
            if (await back.count()) await back.click();
            await s.locator('[data-add-floor]').click();
            await expect(s.locator('[data-floor-draft]')).toBeVisible();
            const draft = await read(page);
            keep(`${key}-quick-draft`, draft);
            expect.soft(draft.overflow, `${key}: a new floor's form, nothing scrolls`).toEqual(FITS);
            if (b.n === 3) await shot(page, `draft-${key}`);
          }
        });

        test(`${lang} ${sizeName(size)}: the dry run's picture and a reader's never scroll with 40 floors`, async ({ page }, info) => {
          test.skip(info.project.name !== project, `the ${project} project's size`);
          const data: Data = { n: 40, long: false, edit: true };
          await page.setViewportSize(size);
          await install(page, lang, data);
          const key = `${lang}-${sizeName(size)}`;
          const s = await open(page);
          await step(page, s, 'wizard');
          if (await s.locator('[data-wiz-next]').count()) await s.locator('[data-wiz-next]').click();
          await s.locator('[data-wizard-preview]').click();
          await expect(s.locator('[data-plan="wizard"]')).toBeVisible();
          const plan = await read(page);
          keep(`${key}-plan`, plan);
          await shot(page, `plan-${key}`);
          expect.soft(plan.overflow, `${key}: the dry run, nothing scrolls`).toEqual(FITS);
          expect.soft(plan.floors.length, `${key}: the dry run's page has at least two floors`).toBeGreaterThanOrEqual(2);
          data.edit = false;
          const r = await open(page);
          await step(page, r, 'building');
          const reader = await read(page);
          keep(`${key}-reader`, reader);
          expect.soft(reader.overflow, `${key}: a reader, nothing scrolls`).toEqual(FITS);
          expect.soft(reader.floors.length, `${key}: a reader's page has at least two floors`).toBeGreaterThanOrEqual(2);
          // one panel at a time has the whole width for a reader too (the two columns of a wide screen were kept on a phone)
          if (size.width < 1024) {
            const [panel, all] = await Promise.all([r.locator('[data-structure-building]').boundingBox(), r.locator('[data-structure-edit]').boundingBox()]);
            expect.soft(Math.round(panel?.width ?? 0), `${key}: a reader's building has the whole width`).toBe(Math.round(all?.width ?? -1));
          }
        });

        test(`${lang} ${sizeName(size)}: a car park of 60 spaces, and a site of two buildings - nothing scrolls, no space goes uncounted`, async ({ page }, info) => {
          test.skip(info.project.name !== project, `the ${project} project's size`);
          test.setTimeout(120_000);
          const data: Data = { n: 12, long: false, edit: true, spaces: 60, buildings: 2 };
          await page.setViewportSize(size);
          await install(page, lang, data);
          const key = `${lang}-spaces-${sizeName(size)}`;
          const s = await open(page);
          await step(page, s, 'wizard');
          expect.soft((await read(page)).overflow, `${key}: the quick start, nothing scrolls`).toEqual(FITS);
          if (await s.locator('[data-wiz-next]').count()) {
            await s.locator('[data-wiz-next]').click();
            expect.soft((await read(page)).overflow, `${key}: the quick start's second part, nothing scrolls`).toEqual(FITS);
            await shot(page, `quick2-${key}`);
          }
          await step(page, s, 'building');
          const pages = [await read(page)];
          while (pages.length < 12 && (await pagerDown(s).count()) && (await pagerDown(s).isEnabled())) {
            await pagerDown(s).click();
            pages.push(await read(page));
          }
          const last = pages[pages.length - 1];
          keep(key, last);
          await step(page, s, 'floor');
          expect.soft((await read(page)).overflow, `${key}: the floor step, nothing scrolls`).toEqual(FITS);
          await step(page, s, 'building');
          await shot(page, key);
          for (const [i, p] of pages.entries()) expect.soft(p.overflow, `${key} page ${i + 1}: nothing scrolls`).toEqual(FITS);
          expect.soft(last.still, `${key}: the layout holds still`).toBe(true);
          expect.soft(pages.flatMap((p) => p.floors), `${key}: every floor is on one page`).toEqual(Array.from({ length: 12 }, (_, i) => `f${11 - i}`));
          // the car park on the last page: its spaces, and the rest of them counted in the cell that opens the floor
          const park = picture(s).locator('[data-floor="f0"]');
          const more = park.locator('[data-more-units]');
          const folded = (await more.count()) > 0;
          const rest = folded ? Number((await more.innerText()).replace('+', '')) : 0;
          expect.soft((await park.locator('[data-unit]').count()) + rest, `${key}: every space is shown or counted`).toBe(60);
          if (folded) {
            await more.click();
            await settle(page);
            await expect(s.locator('[data-structure-floor]')).toBeVisible();
            await step(page, s, 'building');
            const opened = await read(page);
            expect.soft(opened.chosen, `${key}: the cell opened its floor`).toBe('f0');
            expect.soft(opened.overflow, `${key}: back at the picture, nothing scrolls`).toEqual(FITS);
          }
        });
      }
    }

    test(`${lang}: the page follows the height - a tall screen shows more floors, a low one fewer`, async ({ page }, info) => {
      const tall = LOWER[info.project.name][0];
      const low = info.project.name === 'desktop' ? SIZES.desktop[0] : LOWER[info.project.name][1];
      await page.setViewportSize(tall);
      await install(page, lang, { n: 40, long: false, edit: true });
      const s = await open(page);
      await step(page, s, 'building');
      const big = await read(page);
      await page.setViewportSize(low);
      await step(page, s, 'building');
      const small = await read(page);
      // the phone's 844 px hold ten or so; a tablet upright and a computer have room for more
      if (info.project.name !== 'mobile') expect.soft(big.floors.length, `${sizeName(tall)}: more than ten floors a page`).toBeGreaterThan(10);
      expect.soft(big.floors.length, 'the taller window shows more').toBeGreaterThan(small.floors.length);
      expect.soft(small.floors.length, `${sizeName(low)}: fewer than ten floors a page`).toBeLessThan(10);
      expect.soft(small.overflow, `${sizeName(low)}: nothing scrolls`).toEqual(FITS);
    });

    test(`${lang}: the chosen floor stays on the page shown through a resize, and a size gets the same page every time`, async ({ page }, info) => {
      const sizes = info.project.name === 'desktop' ? [...SIZES.desktop].reverse() : info.project.name === 'tablet' ? [...SIZES.tablet, { width: 768, height: 640 }]
        : [...SIZES.mobile, { width: 412, height: 780 }];
      test.setTimeout(120_000);
      await page.setViewportSize(sizes[0]);
      await install(page, lang, { n: 40, long: false, edit: true });
      const s = await open(page);
      await step(page, s, 'building');
      await pagerDown(s).click();
      // a floor in the middle of the building, chosen by its name (the floor step opens where the panels stand one at a time)
      const chosen = (await read(page)).floors[2];
      await picture(s).locator(`[data-floor="${chosen}"] .fno`).click();
      await settle(page);
      const pages: Record<string, string[]> = {};
      for (const size of [...sizes, ...[...sizes].reverse(), ...sizes]) {
        await page.setViewportSize(size);
        await step(page, s, 'building');
        const m = await read(page);
        expect.soft(m.floors, `${sizeName(size)}: the chosen floor ${chosen} is on the page`).toContain(chosen);
        expect.soft(m.chosen, `${sizeName(size)}: and it is the chosen one`).toBe(chosen);
        expect.soft(m.overflow, `${sizeName(size)}: nothing scrolls`).toEqual(FITS);
        expect.soft(m.still, `${sizeName(size)}: the layout holds still`).toBe(true);
        (pages[sizeName(size)] ??= []).push(m.floors.join(','));
      }
      for (const [size, seen] of Object.entries(pages)) expect.soft([...new Set(seen)].length, `${size}: the same page each time the window is that size`).toBe(1);
    });

    test(`${lang}: looking at other floors than the chosen one - a resize keeps the first floor looked at on the page`, async ({ page }, info) => {
      const [from, to] = LOWER[info.project.name];
      await page.setViewportSize(from);
      await install(page, lang, { n: 40, long: false, edit: true });
      const s = await open(page);
      await step(page, s, 'building');
      await pagerDown(s).click();
      const before = await read(page);
      expect(before.floors, 'the top floor is chosen, and it is not on this page').not.toContain('f39');
      await page.setViewportSize(to);
      const after = await read(page);
      expect.soft(after.floors, `${sizeName(to)}: the first floor looked at is still on the page`).toContain(before.floors[0]);
      expect.soft(after.overflow, `${sizeName(to)}: nothing scrolls`).toEqual(FITS);
    });

    test(`${lang}: the focus - the last page's first floor takes it from the key that turned off; a resize leaves it on a floor of the page`, async ({ page }, info) => {
      const [from, to] = LOWER[info.project.name];
      await page.setViewportSize(from);
      await install(page, lang, { n: 40, long: false, edit: true });
      const s = await open(page);
      await step(page, s, 'building');
      for (let i = 0; i < 40 && (await pagerDown(s).isEnabled()); i++) {
        await pagerDown(s).focus();
        await page.keyboard.press('Enter');
        await settle(page);
      }
      const last = await read(page);
      expect.soft(await focused(page), 'the "floors below" key turned off on the last page: the focus is on its first floor').toBe(`floor:${last.floors[0]}`);
      // the focus on the first floor of the last page, then the window lower: the floors are divided anew, the focus stays on that floor
      await picture(s).locator(`[data-floor="${last.floors[0]}"] .fno`).focus();
      await page.setViewportSize(to);
      const low = await read(page);
      expect.soft(low.overflow, `${sizeName(to)}: nothing scrolls`).toEqual(FITS);
      expect.soft(low.floors, `${sizeName(to)}: that floor is on the page`).toContain(last.floors[0]);
      expect.soft(await focused(page), 'and it still has the focus').toBe(`floor:${last.floors[0]}`);
      // the focus on the lowest floor of the first page, whose top is the chosen one: lower, that floor is on another page, and the chosen one takes it
      await page.setViewportSize(from);
      await settle(page);
      for (let i = 0; i < 40 && (await s.locator('[data-floors-up]').isEnabled()); i++) {
        await s.locator('[data-floors-up]').click();
        await settle(page);
      }
      const first = await read(page);
      const lowest = first.floors[first.floors.length - 1];
      await picture(s).locator(`[data-floor="${lowest}"] .fno`).focus();
      await page.setViewportSize(to);
      const top = await read(page);
      expect.soft(top.floors, `${sizeName(to)}: the first page has fewer floors`).not.toContain(lowest);
      expect.soft(top.floors, 'and the chosen one').toContain(first.chosen);
      expect.soft(await focused(page), 'the chosen floor takes the focus of the floor that is on another page now').toBe(`floor:${first.chosen}`);
    });

    test(`${lang}: a floor added to a building of many - it is on the page, and every page is divided anew and fits`, async ({ page }, info) => {
      const size = SIZES[info.project.name][0];
      await page.setViewportSize(size);
      await install(page, lang, { n: 40, long: false, edit: true });
      const s = await open(page);
      await step(page, s, 'building');
      const before = await read(page);
      await step(page, s, 'wizard');
      await s.locator('[data-add-floor]').click();
      await s.locator('[data-add-floor-save]').click();
      await expect(s.locator('[data-floor-draft]')).toHaveCount(0);
      await step(page, s, 'building');
      const pages = [await read(page)];
      expect.soft(pages[0].chosen, 'the new floor is chosen, and on the page').toBe('f40');
      while (pages.length < 40 && (await pagerDown(s).isEnabled())) {
        await pagerDown(s).click();
        pages.push(await read(page));
      }
      for (const [i, p] of pages.entries()) expect.soft(p.overflow, `page ${i + 1}: nothing scrolls`).toEqual(FITS);
      expect.soft(pages.flatMap((p) => p.floors), 'every floor is on one page, the new one first').toEqual(Array.from({ length: 41 }, (_, i) => `f${40 - i}`));
      expect.soft(new Set(pages.map((p) => p.kept)).size, 'every page keeps the same height').toBe(1);
      expect.soft(Math.abs(pages[0].kept - before.kept), 'the pages are as high as the screen allows, as before').toBeLessThanOrEqual(40);
    });

    test(`${lang}: another user's floors, loaded with the chosen floor as it was - the pages are divided anew, and nothing scrolls`, async ({ page }, info) => {
      await page.setViewportSize(SIZES[info.project.name][0]);
      const data: Data = { n: 12, long: false, edit: true, meanwhile: 28 };
      await install(page, lang, data);
      const s = await open(page);
      await step(page, s, 'building');
      const chosen = (await read(page)).chosen;
      await step(page, s, 'wizard');
      await s.locator('[data-add-floor]').click();
      await s.locator('[data-add-floor-save]').click();
      await expect.poll(() => data.meanwhile, 'the write was refused').toBe(0);
      await s.locator('[data-floor-draft] sw-button').last().click();
      await expect(s.locator('[data-structure-wizard]'), 'the building is loaded again').toContainText('40');
      await step(page, s, 'building');
      let now = await read(page);
      expect.soft(now.chosen, 'the chosen floor stays, and its page is shown').toBe(chosen);
      for (let i = 0; i < 40 && (await s.locator('[data-floors-up]').isEnabled()); i++) await s.locator('[data-floors-up]').click();
      now = await read(page);
      const pages = [now];
      while (pages.length < 40 && (await pagerDown(s).isEnabled())) {
        await pagerDown(s).click();
        pages.push(await read(page));
      }
      for (const [i, p] of pages.entries()) expect.soft(p.overflow, `page ${i + 1}: nothing scrolls`).toEqual(FITS);
      expect.soft(pages.flatMap((p) => p.floors), 'every floor is on one page').toEqual(Array.from({ length: 40 }, (_, i) => `f${39 - i}`));
    });

    test(`${lang}: a sweep of window heights - 40 floors with long names never scroll, never a floor alone, and every size holds still`, async ({ page }, info) => {
      test.setTimeout(240_000);
      const width = info.project.name === 'mobile' ? 390 : info.project.name === 'tablet' ? 1024 : 1280;
      const [low, high] = info.project.name === 'mobile' ? [640, 940] : [600, 900];
      await page.setViewportSize({ width, height: high });
      await install(page, lang, { n: 40, long: true, edit: true });
      const s = await open(page);
      const faults: string[] = [];
      for (let height = high; height >= low; height -= 20) {
        await page.setViewportSize({ width, height });
        for (const panel of ['building', 'wizard'] as const) {
          await step(page, s, panel);
          const m = await read(page);
          const at = `${width}x${height} ${panel}`;
          if (JSON.stringify(m.overflow) !== JSON.stringify(FITS)) faults.push(`${at}: scrolls ${JSON.stringify(m.overflow)}`);
          if (!m.still) faults.push(`${at}: the layout did not hold still`);
          if (m.floors.length === 1) faults.push(`${at}: one floor on the page`);
        }
      }
      expect(faults, `${lang} ${width} px wide, ${low}-${high} px tall`).toEqual([]);
    });

    test(`${lang}: the phone turned lower while choosing for the ground floor - that part stays on screen with its choice, and the focus follows the parts`, async ({ page }, info) => {
      test.skip(info.project.name !== 'mobile', 'the phone project');
      await page.setViewportSize({ width: 390, height: 844 });
      await install(page, lang, { n: 3, long: false, edit: true });
      const s = await open(page);
      await step(page, s, 'wizard');
      await expect(s.locator('[data-wiz-next]'), '390x844: the whole quick start').toHaveCount(0);
      await s.locator('[data-ground] button').nth(1).click();
      await page.setViewportSize({ width: 360, height: 640 });
      expect.soft((await read(page)).overflow, '360x640: nothing scrolls').toEqual(FITS);
      await expect(s.locator('[data-ground]'), 'the ground floor\'s choice is still on screen').toBeVisible();
      await expect(s.locator('[data-stepper="per"]')).toHaveCount(0);
      // back to the counts and on again: the focus follows the part
      await s.locator('[data-wiz-back]').click();
      await expect(s.locator('[data-stepper="per"]')).toBeVisible();
      expect.soft(await focused(page), 'the focus on the key that goes on').toContain('data-wiz-next');
      await s.locator('[data-wiz-next]').click();
      await expect(s.locator('[data-ground]')).toBeVisible();
      expect.soft(await focused(page), 'the focus on the key that goes back').toContain('data-wiz-back');
      await page.setViewportSize({ width: 390, height: 844 });
      await expect(s.locator('[data-stepper="per"]'), 'back at 390x844: both parts together again').toBeVisible();
      await expect(s.locator('[data-ground]')).toBeVisible();
      await expect(s.locator('[data-ground] button').nth(1), 'the choice is kept').toHaveAttribute('aria-pressed', 'true');
    });
  }

  // FLAKY-TENANTS-2790: the fit ran a frame after the browser had told the screen its new size, so the layout of the old size was painted in
  // the new one - 1280x840 scrolled by 16 px and 1280x720 by 5, for some 50 ms, and for over half a second on a slow computer
  test('a window made lower, then higher: no painted frame scrolls - the new size is fitted before it is painted', async ({ page }, info) => {
    test.setTimeout(120_000);
    const width = info.project.name === 'mobile' ? 390 : info.project.name === 'tablet' ? 1024 : 1280;
    const [low, high] = info.project.name === 'mobile' ? [640, 940] : [600, 900];
    await page.setViewportSize({ width, height: high });
    await install(page, 'he', { n: 40, long: true, edit: true });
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
