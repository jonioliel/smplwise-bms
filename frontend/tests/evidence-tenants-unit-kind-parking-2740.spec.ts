import { test, expect, type Locator, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installGeneratorMock, url } from './generator-mocks';
import { gotoApp } from './helpers/app-ready';
import { settle } from './helpers/settle';
import { expectNoSidewaysScroll } from './helpers/no-sideways-scroll';

// TENANTS-UNIT-KIND-PARKING-2740 (docs/changes/TENANTS-UNIT-KIND-PARKING-2740.md): parking ("חניה") as a unit kind on the REAL build,
// every project (desktop 1440x900, tablet 1024x768, phone 390x844), against a mocked API: the structure picture tells a parking space
// by its own fill and its label and names it in the legend (a storage unit keeps its own), the floor editor offers parking beside the
// five other kinds and sends it, the payment form offers an amount for parking in a demand by kind and a parking chip for the audience,
// in Hebrew and in English; the control screens never scroll. Invented data only.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-tenants-unit-kind-parking-2740.spec.ts --workers=2
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../test-results/tenants-unit-kind-parking-2740');
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const NOW = '2027-03-01T08:00:00Z';
const DUE = '2027-03-10';
const MANAGER = ['tenants.view', 'tenants.manage', 'tenants.structure', 'tenants.configure', 'notices.view'];
const TREASURER = ['tenants.view', 'tenants.payments.view', 'tenants.payments.manage', 'notices.view'];
const NF = { code: 'not_found', user_message: 'x', retryable: false, correlation_id: 'm', details: {} };
type U = { id: string; label: string; kind: string; cards: number; revision: number };
type F = { id: string; name: string; level: number; units: U[] };
type Call = { method: string; path: string; body: unknown };

/** Three floors: apartments, a storeroom and two parking spaces on the ground floor. */
function floorsOf(): F[] {
  return [
    { id: 'f0', name: 'קרקע', level: 0, units: [{ id: 'p1', label: 'ח1', kind: 'parking', cards: 0, revision: 1 }, { id: 'p2', label: 'ח2', kind: 'parking', cards: 0, revision: 1 },
      { id: 's1', label: 'מ1', kind: 'storage', cards: 0, revision: 1 }] },
    { id: 'f1', name: 'קומה 1', level: 1, units: [{ id: 'u1', label: '1', kind: 'apartment', cards: 2, revision: 1 }, { id: 'u2', label: '2', kind: 'apartment', cards: 1, revision: 1 },
      { id: 'u3', label: '3', kind: 'apartment', cards: 0, revision: 1 }] },
    { id: 'f2', name: 'קומה 2', level: 2, units: [{ id: 'u4', label: '4', kind: 'apartment', cards: 1, revision: 1 }, { id: 'u5', label: '5', kind: 'apartment', cards: 0, revision: 1 }] },
  ];
}

class Mock {
  floors = floorsOf();
  rev = 1;
  calls: Call[] = [];
  previews: Record<string, unknown>[] = [];

  unitView(u: U, f: F) {
    return { ...u, floor_id: f.id, entrance: '', sort_order: 0, state: u.cards ? 'occupied' : u.kind === 'vacant' ? 'vacant' : 'empty', area_centi: null };
  }
  editor() {
    return {
      building_id: 'b1', building_name: 'בניין הדקל', site_kind: 'residential', revision: `r${this.rev}`, can_edit: true, can_manage: true,
      units: this.floors.reduce((n, f) => n + f.units.length, 0), cards: this.floors.reduce((n, f) => n + f.units.reduce((m, u) => m + u.cards, 0), 0),
      floors: this.floors.map((f) => ({ id: f.id, name: f.name, level: f.level, removable: false, units: f.units.map((u) => this.unitView(u, f)) })),
      limits: { per_floor: 60, add_floors: 100, level_min: -10, level_max: 200, label_max: 40, import_bytes: 983040, import_rows: 5000 },
    };
  }
  summary(perms: string[]) {
    const has = (p: string) => perms.includes(p);
    return {
      kind: 'residential',
      buildings: [{ id: 'b1', name: 'בניין הדקל', site_id: 's1', site_name: 'אתר לדוגמה', kind: 'residential', floors: 3, units: 8, cards: 4, committee: false, can_manage: has('tenants.manage'), sees_phones: false }],
      can: { view: true, manage: has('tenants.manage'), structure: has('tenants.structure'), phones: false, file: false, file_export: false, reveal: false, messages_send: false,
        messages_urgent: false, receipts: false, inbox: false, inbox_committee: false, payments_view: has('tenants.payments.view'), payments_manage: has('tenants.payments.manage'),
        committee: false, configure: has('tenants.configure') },
    };
  }
  preview(body: Record<string, unknown>) {
    const amounts = (body.kind_amounts ?? {}) as Record<string, number>;
    const kinds = ((body.audience ?? {}) as { kinds?: string[] }).kinds ?? [];
    const units = this.floors.flatMap((f) => f.units.filter((u) => kinds.includes(u.kind)).map((u) => ({ unit_id: u.id, unit_label: u.label, unit_kind: u.kind, floor_id: f.id,
      floor_name: f.name, area_centi: null, amount_minor: body.split === 'kind' ? amounts[u.kind] ?? null : Number(body.amount_minor), problem: null })));
    return { split: body.split ?? 'same', currency: 'ILS', count: units.length, total_minor: units.reduce((s, u) => s + (u.amount_minor ?? 0), 0), problems: 0, units };
  }
  charge() {
    const rows = this.floors.flatMap((f) => f.units.filter((u) => u.kind === 'apartment').map((u) => ({ id: `r-${u.id}`, unit_id: u.id, unit_label: u.label, unit_kind: u.kind,
      floor_id: f.id, floor_name: f.name, period: '2027-03', due_date: DUE, state: 'unpaid', paid_via: null, means: null, reference: '', reported_at: null, decided_at: null,
      revision: 1, reporters: [], amount_minor: 25000, area_centi: null })));
    const counts = { unpaid: rows.length, late: 0, reported: 0, paid: 0, exempt: 0, total: rows.length, expected_minor: rows.length * 25000, collected_minor: 0 };
    const charge = { id: 'ch-1', building_id: 'b1', building_name: 'בניין הדקל', title: 'ועד בית', amount_minor: 25000, currency: 'ILS', due_date: DUE, recurrence: 'monthly',
      audience: { floors: [], units: [], kinds: [] }, payee: 'גזבר הוועד', pay_link: '', state: 'open', created_at: '2027-01-01T08:00:00Z', closed_at: null, revision: 1,
      period: '2027-03', counts, split: 'same', kind_amounts: {}, area_rate_minor: null };
    const pic = this.floors.map((f) => ({ id: f.id, name: f.name, level: f.level, units: f.units.map((u) => ({ id: u.id, label: u.label, kind: u.kind,
      row_id: u.kind === 'apartment' ? `r-${u.id}` : null, state: u.kind === 'apartment' ? 'unpaid' : null })) }));
    return { charge, periods: ['2027-03'], period: '2027-03', rows, floors: pic, counts, mode: 'report_then_approve', can_manage: true, can_delete: false };
  }

  async handle(route: Route, perms: string[]) {
    const req = route.request();
    const p = new URL(req.url()).pathname.replace(/^.*\/api\/v1\//, '');
    const method = req.method();
    const body = (method === 'GET' || method === 'DELETE' ? null : (() => { try { return req.postDataJSON(); } catch { return null; } })()) as Record<string, unknown> | null;
    this.calls.push({ method, path: p, body });
    if (p === 'tenants/summary') return json(route, this.summary(perms));
    if (p === 'tenants/buildings/b1/structure/editor') return json(route, this.editor());
    if (p === 'tenants/buildings/b1/structure') {
      const e = this.editor();
      return json(route, { building_id: 'b1', revision: e.revision, floors: e.floors });
    }
    const m = p.match(/^tenants\/units\/([a-z]\d+)$/);
    if (m && method === 'PATCH') {
      for (const f of this.floors) {
        const u = f.units.find((x) => x.id === m[1]);
        if (!u) continue;
        Object.assign(u, { kind: body?.kind ?? u.kind, label: body?.label ?? u.label, revision: u.revision + 1 });
        this.rev++;
        return json(route, { unit: this.unitView(u, f), structure: this.editor() });
      }
      return json(route, NF, 404);
    }
    if (p === 'tenants/charges' && method === 'GET') {
      return json(route, { buildings: [{ id: 'b1', name: 'בניין הדקל', site_name: 'אתר לדוגמה', can_manage: true }], total: 1, offset: 0, limit: 50, charges: [this.charge().charge] });
    }
    if (p === 'tenants/charges/preview' && method === 'POST') {
      this.previews.push(body ?? {});
      return json(route, this.preview(body ?? {}));
    }
    if (p === 'tenants/charges/ch-1' && method === 'GET') return json(route, this.charge());
    return json(route, NF, 404);
  }
}

async function install(page: Page, perms: string[], lang: 'he' | 'en' = 'he'): Promise<Mock> {
  const mock = new Mock();
  await page.clock.setFixedTime(new Date(NOW));
  await installGeneratorMock(page, { perms, count: 0, modules: { tickets: false, notices: true, tenants: true, tenants_kind: 'residential' } as unknown as { tickets: boolean } });
  if (lang === 'en') {
    // the English session as the interface keeps it: the stored choice and the account preference (registered after the mock layer so it wins)
    await page.addInitScript(() => { try { localStorage.setItem('sw.ui.lang', 'en'); } catch { /* about:blank has no storage */ } });
    await page.route('**/api/v1/me/prefs', (r) => json(r, { prefs: { 'ui.lang': 'en' }, stored: ['ui.lang'], updated_at: null }));
  }
  await page.route('**/api/v1/notices**', (route) => json(route, { notices: [], can: { view: true, manage: false, manage_all: false, push: false, boards: false, configure: false }, now: NOW,
    defaults: { default_days: 7, default_severity: 'info', push_default: 'by_severity' } }));
  await page.route('**/api/v1/tenants/**', (route) => mock.handle(route, perms));
  return mock;
}

/** Neither the page nor the shell's scroller scrolls (the control-screen rule), on every project. */
async function noScroll(page: Page) {
  await settle(page);
  const o = await page.evaluate(() => {
    const doc = document.scrollingElement as HTMLElement;
    const main = document.querySelector('sw-app')?.shadowRoot?.querySelector('main') as HTMLElement | null;
    return { docY: doc.scrollHeight - doc.clientHeight, docX: doc.scrollWidth - doc.clientWidth, mainY: main ? main.scrollHeight - main.clientHeight : 0 };
  });
  expect(o.docX, 'no sideways scroll').toBeLessThanOrEqual(1);
  await expectNoSidewaysScroll(page, 'the screen');
  expect(o.docY, 'the page does not scroll').toBeLessThanOrEqual(1);
  expect(o.mainY, 'the shell does not scroll').toBeLessThanOrEqual(1);
}

/** The parking pill adds no height of its own: the shell's scroll height and the number of pill rows are the same with it hidden; and
 * nothing scrolls sideways. Used where the screen overflowed before this row (see the English floor editor on the phone). */
async function parkingAddsNoHeight(page: Page, s: Locator) {
  await settle(page);
  const pill = s.locator('[data-cell-edit="3"] button[data-kind="parking"]');
  const measure = async () => ({
    main: await page.evaluate(() => (document.querySelector('sw-app')?.shadowRoot?.querySelector('main') as HTMLElement).scrollHeight),
    rows: await s.locator('[data-cell-edit="3"] .tags button[data-kind]').evaluateAll((bs) =>
      new Set(bs.filter((b) => (b as HTMLElement).offsetParent !== null).map((b) => Math.round(b.getBoundingClientRect().top))).size),
  });
  const withIt = await measure();
  await pill.evaluate((b) => { (b as HTMLElement).style.display = 'none'; });
  await settle(page);
  const without = await measure();
  await pill.evaluate((b) => { (b as HTMLElement).style.display = ''; });
  expect(withIt, 'the parking pill adds no row and no height').toEqual(without);
  const docX = await page.evaluate(() => { const d = document.scrollingElement as HTMLElement; return d.scrollWidth - d.clientWidth; });
  expect(docX, 'no sideways scroll').toBeLessThanOrEqual(1);
  await expectNoSidewaysScroll(page, 'the parking pill');
}

/** The payments screen's own measure: no panel of it overflows either. */
async function panelsFit(page: Page) {
  const over = await page.locator('sw-app tenants-payments').evaluate((host) => [...host.shadowRoot!.querySelectorAll('.panel')]
    .filter((p) => (p as HTMLElement).offsetParent !== null)
    .filter((p) => (p as HTMLElement).scrollHeight > (p as HTMLElement).clientHeight + 1 || (p as HTMLElement).scrollWidth > (p as HTMLElement).clientWidth + 1)
    .map((p) => p.getAttribute('data-step') ?? p.className));
  expect(over, 'no panel overflows').toEqual([]);
}

const structure = (page: Page) => page.locator('sw-app tenants-index tenants-structure');
const payments = (page: Page) => page.locator('sw-app tenants-payments');
const phone = (name: string) => name === 'mobile';
async function stepTo(page: Page, project: string, step: 'building' | 'floor') {
  if (phone(project)) await structure(page).locator(`[data-structure-steps] [data-step-key="${step}"]`).click();
}
async function shot(page: Page, name: string) {
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
}
async function openStructure(page: Page) {
  await page.goto(url('/tenants/structure'));
  const s = structure(page);
  await expect(s.locator('[data-structure-picture]')).toBeVisible({ timeout: 30_000 });
  return s;
}
async function openPayments(page: Page) {
  await gotoApp(page, '/?design=a&skin=classic&scheme=light#/tenants/payments');
  await expect(payments(page)).toBeVisible({ timeout: 30_000 });
  return payments(page);
}

test.describe('TENANTS-UNIT-KIND-PARKING-2740 parking as a unit kind', () => {
  test.beforeAll(() => fs.mkdirSync(OUT, { recursive: true }));

  test('the picture tells parking by its fill and label, the legend names it, the floor editor sets it', async ({ page }, info) => {
    const mock = await install(page, MANAGER);
    const s = await openStructure(page);
    await stepTo(page, info.project.name, 'building');
    const pic = s.locator('[data-structure-picture]');
    const cell = pic.locator('[data-unit="p1"]');
    await expect(cell).toHaveAttribute('data-k', 'parking');
    await expect(cell).toHaveAttribute('title', /חניה/);
    await expect(cell).toHaveAttribute('aria-label', /חניה/);
    await expect(pic.locator('[data-unit="s1"]')).toHaveAttribute('data-k', 'storage');
    const legend = pic.locator('.legend');
    await expect(legend).toContainText('חניה');
    await expect(legend).toContainText('מחסן');
    // the fill is its own: neither the apartment's nor the storeroom's
    const fills = await pic.evaluate((el) => {
      const root = el.getRootNode() as ShadowRoot;
      const bg = (id: string) => getComputedStyle(root.querySelector(`[data-unit="${id}"]`)!).backgroundImage + '|' + getComputedStyle(root.querySelector(`[data-unit="${id}"]`)!).backgroundColor;
      return { parking: bg('p1'), storage: bg('s1'), apartment: bg('u3') };
    });
    expect(fills.parking).not.toBe(fills.storage);
    expect(fills.parking).not.toBe(fills.apartment);
    await noScroll(page);
    await shot(page, `picture-${info.project.name}`);
    await pic.locator('[data-unit="u3"]').click();
    await stepTo(page, info.project.name, 'floor');
    const pills = s.locator('[data-cell-edit="3"] .tags button[data-kind]');
    await expect(pills).toHaveCount(6);
    await expect(s.locator('[data-cell-edit="3"] button[data-kind="parking"]')).toHaveText('חניה');
    await noScroll(page);
    await shot(page, `floor-editor-${info.project.name}`);
    await s.locator('[data-cell-edit="3"] button[data-kind="parking"]').click();
    await expect.poll(() => mock.calls.filter((c) => c.method === 'PATCH').map((c) => [c.path, c.body])).toEqual([['tenants/units/u3', { revision: 1, kind: 'parking' }]]);
    await expect(s.locator('[data-cell-edit="3"] button[data-kind="parking"]')).toHaveAttribute('aria-pressed', 'true');
    await noScroll(page);
  });

  test('English: the picture, the legend and the floor editor say Parking', async ({ page }, info) => {
    await install(page, MANAGER, 'en');
    const s = await openStructure(page);
    await stepTo(page, info.project.name, 'building');
    const pic = s.locator('[data-structure-picture]');
    await expect(pic.locator('[data-unit="p1"]')).toHaveAttribute('title', /Parking/);
    await expect(pic.locator('.legend')).toContainText('Parking');
    await expect(pic.locator('.legend')).toContainText('Storage');
    await pic.locator('[data-unit="u3"]').click();
    await stepTo(page, info.project.name, 'floor');
    await expect(s.locator('[data-cell-edit="3"] button[data-kind="parking"]')).toHaveText('Parking');
    if (info.project.name === 'mobile') {
      // KNOWN, NOT THIS ROW: the English floor editor already overflows the phone's shell with five kinds (the screen's English lead
      // wraps to six lines beside the tabs; measured 2026-12-19 on this branch: 102px with five kinds and the same with six, two pill rows
      // either way). Reported in docs/changes/TENANTS-UNIT-KIND-PARKING-2740.md; here the row proves parking adds nothing to it.
      await parkingAddsNoHeight(page, s);
    } else {
      await noScroll(page);
    }
    await shot(page, `floor-editor-en-${info.project.name}`);
  });

  test('a demand by kind offers an amount for parking and sends it; parking is a chip of the audience', async ({ page }, info) => {
    const mock = await install(page, TREASURER);
    const s = await openPayments(page);
    await s.locator('[data-new-charge-open]').click();
    const dlg = s.locator('[data-new-charge]');
    await dlg.locator('input[data-f="title"]').fill('ועד בית וחניות');
    await dlg.locator('input[data-f="due"]').fill(DUE);
    // the same amount for everyone: parking is one of the kinds, not pressed by default (like the storerooms)
    const chip = dlg.locator('[data-kinds] button', { hasText: 'חניות' });
    await expect(chip).toHaveAttribute('aria-pressed', 'false');
    await expect(dlg.locator('[data-kinds] button')).toHaveCount(6);
    await dlg.locator('[data-f="split"]').getByText('לפי סוג יחידה').click();
    const fields = dlg.locator('[data-kind-amounts] input[data-kind-amount]');
    await expect(fields).toHaveCount(6);
    await expect(dlg.locator('[data-kind-amounts] sw-field[label="חניה"] input[data-kind-amount="parking"]')).toHaveCount(1);
    await dlg.locator('input[data-kind-amount="apartment"]').fill('300');
    await dlg.locator('input[data-kind-amount="parking"]').fill('50');
    await noScroll(page);
    await panelsFit(page);
    await shot(page, `charge-by-kind-${info.project.name}`);
    await s.locator('[data-preview-charge]').click();
    await expect.poll(() => mock.previews.length).toBe(1);
    expect(mock.previews[0]).toMatchObject({ split: 'kind', kind_amounts: { apartment: 30000, parking: 5000 }, audience: { kinds: ['apartment', 'parking'] } });
    const pv = s.locator('[data-preview]');
    await expect(pv.locator('[data-preview-row="p1"]')).toContainText('חניה');
    await expect(pv.locator('[data-preview-row="p1"]')).toContainText('50');
    await expect(pv.locator('[data-preview-row="s1"]')).toHaveCount(0);
    await noScroll(page);
    await panelsFit(page);
  });

  test('English: the payment form says Parking spaces and Parking', async ({ page }, info) => {
    await install(page, TREASURER, 'en');
    const s = await openPayments(page);
    await s.locator('[data-new-charge-open]').click();
    const dlg = s.locator('[data-new-charge]');
    await expect(dlg.locator('[data-kinds] button', { hasText: 'Parking spaces' })).toHaveCount(1);
    await dlg.locator('[data-f="split"]').getByText('By unit kind').click();
    await expect(dlg.locator('[data-kind-amounts] sw-field[label="Parking"] input[data-kind-amount="parking"]')).toHaveCount(1);
    await noScroll(page);
    await panelsFit(page);
    await shot(page, `charge-by-kind-en-${info.project.name}`);
  });
});
