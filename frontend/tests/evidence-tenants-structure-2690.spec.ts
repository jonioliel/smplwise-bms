import { test, expect, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installGeneratorMock, url } from './generator-mocks';
import { expectNoSidewaysScroll } from './helpers/no-sideways-scroll';
import { named, unitTypes } from './helpers/unit-types';

// TENANTS-STRUCT-2690 (docs/changes/TENANTS-STRUCT-2690.md): the "מבנה הבניין" view of Tenant Relations on the REAL build against a
// small stateful mock of its routes (fake buildings and names only) - the view is a tab for the structure right only; floors come from
// the tree and a missing floor is added there; the quick start shows its dry run on the picture and applies exactly it (revision and
// plan sent back); a unit with cards is not removed without moving its cards; a hand-added unit takes a letter; rename and merge; the
// file import shows what will be created and the rows with errors before anything is stored, then saves; the commercial wording; a
// committee member has no tab; the chairperson has the tab read-only (owner answer Q23 of 16.12, TENANTS-ANSWERS-B-2690: the setting that
// added the chairperson to the editors is gone); an empty floor added here is removed here; a vacant unit is never offered for moving cards. Nothing scrolls - not the page, not the shell - on desktop, tablet 1024x768 and phone.
// What it does not prove: the server's rules (tests/test_tenants_structure_2690.py, tests/test_tenants_import_2690.py).
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-tenants-structure-2690.spec.ts --workers=2
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../test-results/tenants-struct-2690');
// UNIT-TYPES-2780: every unit of an answer carries its type and its name, as the server sends them
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(named(body)) });
const NOW = '2026-12-15T08:00:00Z';
const MANAGER = ['tenants.view', 'tenants.manage', 'tenants.structure', 'tenants.configure', 'notices.view'];
const COMMITTEE = ['tenants.view', 'tenants.committee', 'notices.view'];
const CHAIR = ['tenants.view', 'tenants.committee', 'tenants.payments.manage', 'notices.view'];
type Kind = 'residential' | 'commercial';
type U = { id: string; label: string; kind: string; cards: number; revision: number; area?: number | null };
type F = { id: string; name: string; level: number; units: U[]; removable?: boolean };
type Call = { method: string; path: string; body: unknown; query: string };
const NF = { code: 'not_found', user_message: 'x', retryable: false, correlation_id: 'm', details: {} };

/** A tiny stand-in for the structure routes: enough state to show each answer the screen draws. */
class Mock {
  floors: F[] = [
    { id: 'f0', name: 'קרקע', level: 0, units: [{ id: 'u1', label: '1', kind: 'apartment', cards: 0, revision: 1 }, { id: 'u2', label: '2', kind: 'apartment', cards: 0, revision: 1 }] },
    { id: 'f1', name: 'קומה 1', level: 1, units: [{ id: 'u3', label: '3', kind: 'apartment', cards: 2, revision: 1 }, { id: 'u4', label: '4', kind: 'apartment', cards: 0, revision: 1 },
      { id: 'u5', label: '5', kind: 'apartment', cards: 1, revision: 1 }] },
    { id: 'f2', name: 'קומה 2', level: 2, units: [{ id: 'u6', label: '6', kind: 'vacant', cards: 0, revision: 1 }, { id: 'u7', label: '7', kind: 'apartment', cards: 0, revision: 1 }] },
  ];
  rev = 1;
  seq = 100;
  calls: Call[] = [];
  constructor(public perms: string[], public kind: Kind) {}

  unitView(u: U, f: F) {
    const { area, ...rest } = u;
    return { ...rest, floor_id: f.id, entrance: '', sort_order: 0, state: u.cards ? 'occupied' : u.kind === 'vacant' ? 'vacant' : 'empty', area_centi: area ?? null };
  }
  editor() {
    const floors = [...this.floors].sort((a, b) => a.level - b.level);
    return {
      building_id: 'b1', building_name: 'בניין הדקל', site_kind: this.kind, revision: `r${this.rev}`,
      can_edit: this.perms.includes('tenants.structure'),
      can_manage: this.perms.includes('tenants.manage'), units: floors.reduce((n, f) => n + f.units.length, 0), cards: floors.reduce((n, f) => n + f.units.reduce((m, u) => m + u.cards, 0), 0),
      floors: floors.map((f) => ({ id: f.id, name: f.name, level: f.level, cards: f.units.reduce((m, u) => m + u.cards, 0), removable: !!f.removable && !f.units.length, units: f.units.map((u) => this.unitView(u, f)) })),
      limits: { per_floor: 60, add_floors: 100, level_min: -10, level_max: 200, label_max: 40, import_bytes: 983040, import_rows: 5000 },
    };
  }
  summary() {
    const n = this.floors.reduce((s, f) => s + f.units.length, 0);
    const has = (p: string) => this.perms.includes(p);
    return {
      kind: this.kind,
      buildings: [{ id: 'b1', name: 'בניין הדקל', site_id: 's1', site_name: 'אתר לדוגמה', kind: this.kind, floors: this.floors.length, units: n, cards: 3, committee: has('tenants.committee'),
        can_manage: has('tenants.manage'), sees_phones: false }],
      can: { view: true, manage: has('tenants.manage'), structure: has('tenants.structure'), phones: false, file: false, file_export: false, reveal: false, messages_send: false,
        messages_urgent: false, receipts: false, inbox: false, inbox_committee: false, payments_view: false, payments_manage: false, committee: has('tenants.committee'), configure: has('tenants.configure') },
    };
  }
  unit(id: string): { u: U; f: F } | null {
    for (const f of this.floors) for (const u of f.units) if (u.id === id) return { u, f };
    return null;
  }
  /** The wizard: every floor gets `per_floor` units (an exception's count on its floor); surplus units without cards go, with cards stay. */
  wizard(b: { per_floor: number; numbering: string; exceptions?: { floor_id?: string | null; level?: number | null; count: number; type?: string }[] }, apply: boolean) {
    const floors = [...this.floors].sort((a, b2) => a.level - b2.level);
    let n = 0;
    const totals = { floors_added: 0, created: 0, changed: 0, renamed: 0, removed: 0, blocked: 0, units_after: 0 };
    const planned = floors.map((f) => {
      const rule = (b.exceptions ?? []).find((r) => r.floor_id === f.id || r.level === f.level);
      const want = rule ? rule.count : b.per_floor;
      const units: { id: string | null; label: string; kind: string; cards: number; action: string; from_label: string | null; from_kind: string | null }[] = [];
      f.units.forEach((u, i) => {
        if (i < want) units.push({ id: u.id, label: u.label, kind: rule?.type ?? u.kind, cards: u.cards, action: rule?.type && rule.type !== u.kind ? 'change' : 'keep', from_label: u.label, from_kind: u.kind });
        else units.push({ id: u.id, label: u.label, kind: u.kind, cards: u.cards, action: u.cards ? 'blocked' : 'remove', from_label: u.label, from_kind: u.kind });
      });
      while (units.filter((u) => u.action !== 'remove').length < want) units.push({ id: null, label: '', kind: rule?.type ?? 'apartment', cards: 0, action: 'create', from_label: null, from_kind: null });
      for (const u of units) {
        if (u.action === 'remove') continue;
        n += 1;
        const label = b.numbering === 'floor' ? `${f.level}${units.filter((x) => x.action !== 'remove').indexOf(u) + 1}` : String(n);
        if (u.action === 'create') u.label = label;
        else if (b.numbering !== 'keep' && u.label !== label) { u.label = label; u.action = 'change'; }
      }
      for (const u of units) {
        if (u.action === 'create') totals.created++;
        if (u.action === 'remove') totals.removed++;
        if (u.action === 'blocked') totals.blocked++;
        if (u.action === 'change') { totals.changed++; if (u.label !== u.from_label) totals.renamed++; }
      }
      totals.units_after += units.filter((u) => u.action !== 'remove').length;
      return { floor_id: f.id, level: f.level, name: f.name, new: false, units };
    });
    if (apply) {
      this.rev++;
      for (const pf of planned) {
        const f = this.floors.find((x) => x.id === pf.floor_id)!;
        f.units = pf.units.filter((u) => u.action !== 'remove').map((u) => (u.id ? { ...this.unit(u.id)!.u, label: u.label, kind: u.kind, revision: 2 } : { id: `u${++this.seq}`, label: u.label, kind: u.kind, cards: 0, revision: 1 }));
      }
    }
    return { applied: apply, revision: `r${this.rev}`, plan: 'plan-1', totals, floors: planned, ...(apply ? { structure: this.editor() } : {}) };
  }

  async handle(route: Route) {
    const req = route.request();
    const u = new URL(req.url());
    const p = u.pathname.replace(/^.*\/api\/v1\//, '');
    const method = req.method();
    const body: unknown = method === 'GET' || method === 'DELETE' ? null : (() => { try { return req.postDataJSON(); } catch { return req.postDataBuffer()?.length ?? null; } })();
    this.calls.push({ method, path: p, body, query: u.search });
    const b = (body ?? {}) as Record<string, unknown>;
    if (p === 'tenants/summary') return json(route, this.summary());
    if (p === 'tenants/unit-types') return json(route, unitTypes());
    if (p === 'tenants/buildings/b1/structure/editor') return json(route, this.editor());
    if (p === 'tenants/buildings/b1/structure/wizard') {
      if (b.apply && (b.revision !== `r${this.rev}` || b.plan !== 'plan-1')) return json(route, { code: 'tenants_structure_moved', user_message: 'השתנה', retryable: false, correlation_id: 'm', details: {} }, 409);
      return json(route, this.wizard(b as never, !!b.apply));
    }
    if (p === 'tenants/buildings/b1/floors' && method === 'POST') {
      const f: F = { id: `f${++this.seq}`, name: String(b.name), level: Number(b.level), units: [], removable: true };
      this.floors.push(f);
      this.rev++;
      return json(route, { floor: { id: f.id, name: f.name, level: f.level }, structure: this.editor() }, 201);
    }
    const fm = p.match(/^tenants\/floors\/(f\d+)$/);
    if (fm && method === 'DELETE') {
      const f = this.floors.find((x) => x.id === fm[1]);
      if (!f) return json(route, NF, 404);
      if (!f.removable || f.units.length) return json(route, { code: 'tenants_floor_not_ours', user_message: 'לא כאן', retryable: false, correlation_id: 'm', details: {} }, 409);
      this.floors = this.floors.filter((x) => x !== f);
      this.rev++;
      return json(route, { ok: true, id: f.id, structure: this.editor() });
    }
    if (p === 'tenants/units' && method === 'POST') {
      const f = this.floors.find((x) => x.id === b.floor_id)!;
      const last = f.units[f.units.length - 1]?.label ?? `${f.level}0`;
      const base = last.replace(/[א-ת]+$/, '');
      const letter = [...'אבגדהוזחטי'].find((ch) => !f.units.some((x) => x.label === `${base}${ch}`))!;
      const nu: U = { id: `u${++this.seq}`, label: (b.label as string) || `${base}${letter}`, kind: String(b.kind ?? 'apartment'), cards: 0, revision: 1 };
      f.units.push(nu);
      this.rev++;
      return json(route, { unit: this.unitView(nu, f), structure: this.editor() }, 201);
    }
    const m = p.match(/^tenants\/units\/(u\d+)(\/merge)?$/);
    if (m) {
      const hit = this.unit(m[1]);
      if (!hit) return json(route, NF, 404);
      if (method === 'PATCH') {
        Object.assign(hit.u, { label: b.label ?? hit.u.label, kind: b.kind ?? hit.u.kind, revision: hit.u.revision + 1, ...('area_centi' in b ? { area: b.area_centi as number | null } : {}) });
        this.rev++;
        return json(route, { unit: this.unitView(hit.u, hit.f), structure: this.editor() });
      }
      if (method === 'DELETE') {
        const to = u.searchParams.get('move_to');
        if (hit.u.cards && !to) return json(route, { code: 'tenants_unit_has_cards', user_message: 'יש כרטיסים', retryable: false, correlation_id: 'm', details: { cards: hit.u.cards } }, 409);
        const moved = hit.u.cards;
        if (to) this.unit(to)!.u.cards += moved;
        hit.f.units = hit.f.units.filter((x) => x.id !== hit.u.id);
        this.rev++;
        return json(route, { ok: true, id: hit.u.id, moved, structure: this.editor() });
      }
      if (m[2] && method === 'POST') {
        const into = this.unit(String(b.into))!;
        const moved = hit.u.cards;
        into.u.cards += moved;
        hit.f.units = hit.f.units.filter((x) => x.id !== hit.u.id);
        this.rev++;
        return json(route, { unit: this.unitView(into.u, into.f), moved, structure: this.editor() });
      }
    }
    if (p === 'tenants/import/preview') {
      return json(route, {
        plan_id: 'imp-1', expires_in: 1800, building_id: 'b1', file: { kind: 'csv', rows: 4, sheet: null },
        columns: [{ index: 0, header: 'קומה', field: 'floor' }, { index: 1, header: 'דירה', field: 'unit' }, { index: 2, header: 'שם', field: 'name' },
          { index: 3, header: 'טלפון', field: 'phone' }, { index: 4, header: 'הערה', field: null }],
        totals: { rows: 4, floors_new: 1, units_new: 2, cards_new: 2, cards_updated: 0, unchanged: 0, errors: 2, warnings: 0 },
        needs: { structure: true, manage: true }, can_apply: true,
        floors_new: [{ level: 3, name: 'קומה 3' }], units_new: [{ level: 3, label: '31', kind: 'apartment' }, { level: 3, label: '32', kind: 'apartment' }],
        rows: [
          { row: 2, floor: '3', unit: '31', name: 'נועה לדוגמה', phone_masked: '••••••41', role: 'owner', action: 'create', creates: ['floor', 'unit', 'card'], errors: [], warnings: [], depends_on: [{ unit: '32', row: 3 }] },
          { row: 3, floor: '3', unit: '32', name: 'איתי לדוגמה', phone_masked: '••••••18', role: 'tenant', action: 'create', creates: ['unit', 'card'], errors: [], warnings: [] },
          { row: 4, floor: 'abc', unit: '7', name: 'שירה לדוגמה', phone_masked: null, role: null, action: 'error', creates: [], errors: ['floor_invalid'], warnings: [] },
          { row: 5, floor: '2', unit: '3', name: 'עומר לדוגמה', phone_masked: null, role: null, action: 'error', creates: [], errors: ['unit_other_floor'], warnings: [] },
        ],
        rows_shown: 4,
      });
    }
    if (p === 'tenants/import/template') { // TENANTS-IMPORT-TEMPLATE-2740: the file itself is the server's (tests/test_tenants_import_template_2740.py)
      const csv = u.searchParams.get('format') === 'csv';
      return route.fulfill({ status: 200, contentType: csv ? 'text/csv; charset=utf-8' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        headers: { 'Content-Disposition': `attachment; filename="tenants-import-template.${csv ? 'csv' : 'xlsx'}"` }, body: Buffer.from(csv ? 'קומה,דירה\r\n' : 'PK') });
    }
    if (p === 'tenants/import/apply') {
      const f: F = { id: `f${++this.seq}`, name: 'קומה 3', level: 3, units: [{ id: `u${++this.seq}`, label: '31', kind: 'apartment', cards: 1, revision: 1 }, { id: `u${++this.seq}`, label: '32', kind: 'apartment', cards: 1, revision: 1 }] };
      this.floors.push(f);
      this.rev++;
      return json(route, { applied: true, totals: { rows: 4, floors_new: 1, units_new: 2, cards_new: 2, cards_updated: 0, unchanged: 0, errors: 2, warnings: 0 }, structure: this.editor() });
    }
    if (p === 'tenants/buildings/b1/structure') {
      const e = this.editor();
      return json(route, { building_id: 'b1', revision: e.revision, floors: e.floors });
    }
    return json(route, NF, 404);
  }
}

async function install(page: Page, perms = MANAGER, kind: Kind = 'residential'): Promise<Mock> {
  const mock = new Mock(perms, kind);
  await page.clock.setFixedTime(new Date(NOW));
  await installGeneratorMock(page, { perms, count: 0, modules: { tickets: false, notices: true, tenants: true, tenants_kind: kind } as unknown as { tickets: boolean } });
  await page.route('**/api/v1/notices**', (route) => json(route, { notices: [], can: { view: true, manage: false, manage_all: false, push: false, boards: false, configure: false }, now: NOW,
    defaults: { default_days: 7, default_severity: 'info', push_default: 'by_severity' } }));
  await page.route('**/api/v1/tenants/**', (route) => mock.handle(route));
  return mock;
}

/** Neither the page nor the shell's scroller scrolls (the control-screen rule), on every project. */
async function noScroll(page: Page) {
  const o = await page.evaluate(() => {
    const doc = document.scrollingElement as HTMLElement;
    const main = document.querySelector('sw-app')?.shadowRoot?.querySelector('main') as HTMLElement | null;
    return { docY: doc.scrollHeight - doc.clientHeight, docX: doc.scrollWidth - doc.clientWidth, mainY: main ? main.scrollHeight - main.clientHeight : 0 };
  });
  expect(o.docX).toBeLessThanOrEqual(1);
  await expectNoSidewaysScroll(page, 'the structure screen');
  expect(o.docY).toBeLessThanOrEqual(1);
  expect(o.mainY).toBeLessThanOrEqual(1);
}

const screen = (page: Page) => page.locator('sw-app tenants-index tenants-structure');
const phone = (name: string) => name === 'mobile';
async function stepTo(page: Page, project: string, step: 'wizard' | 'building' | 'floor') {
  if (phone(project)) await screen(page).locator(`[data-structure-steps] [data-step-key="${step}"]`).click();
}
/** GATE-FLAKES-2720: the editor's address, then its first load (the buildings, then the first one's editor: two reads on a cold page).
 * A test used to look for its first control at once with the default 5 s, and on the desktop nothing else waited (on the phone the first
 * step press does); under a full run's load the editor was not drawn yet (2.70: "the quick start", the stepper not found). */
async function openEditor(page: Page) {
  await page.goto(url('/tenants/structure'));
  const s = screen(page);
  await expect(s.locator('[data-structure-picture]')).toBeVisible({ timeout: 30_000 });
  return s;
}
async function shot(page: Page, name: string) {
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
}

test.describe('TENANTS-STRUCT-2690 the building structure editor', () => {
  test.beforeAll(() => fs.mkdirSync(OUT, { recursive: true }));

  test('a tab for the structure right; floors from the tree; a missing floor is added to the tree and removed here', async ({ page }, info) => {
    const mock = await install(page);
    const s = await openEditor(page);
    // the category's tabs: residents, the structure, the notice board (the phone shows the area tabs differently: skipped there, as CORE's shell evidence does)
    if (!phone(info.project.name)) await expect(page.locator('sw-app sw-tabs[data-area-tabs]').first().locator('[role="tab"]')).toHaveText(['דיירים', 'מבנה הבניין', 'פרטיות', 'לוח הודעות']); // + PRIVACY (tenants.manage)
    await expect(s.locator('[data-structure-counts]')).toContainText('7 דירות ב-3 קומות');
    await expect(s.locator('.u, [data-unit]').first()).toBeAttached();
    await noScroll(page);
    await shot(page, `editor-${info.project.name}`);
    await stepTo(page, info.project.name, 'wizard');
    await s.locator('[data-add-floor]').click();
    await expect(s.locator('[data-floor-draft] [data-floor-level]')).toHaveValue('3');
    await s.locator('[data-add-floor-save]').click();
    await expect.poll(() => mock.calls.filter((c) => c.path === 'tenants/buildings/b1/floors').map((c) => c.body)).toEqual([{ name: 'קומה 3', level: 3 }]);
    await stepTo(page, info.project.name, 'building');
    await expect(s.locator('[data-structure-counts]')).toContainText('ב-4 קומות');
    await noScroll(page);
    // the floor just added is empty and this screen's own: it is removed from the same screen, after a confirmation
    await stepTo(page, info.project.name, 'floor');
    await s.locator('[data-floor-remove]').click();
    await expect(s.locator('[data-ask="floor"]')).toContainText('קומה 3');
    expect(mock.calls.filter((c) => c.path.startsWith('tenants/floors/'))).toEqual([]);
    await noScroll(page);
    await shot(page, `floor-remove-${info.project.name}`);
    await s.locator('[data-ask="floor"] [data-ask-yes]').click();
    await expect.poll(() => mock.calls.filter((c) => c.path.startsWith('tenants/floors/')).map((c) => c.method)).toEqual(['DELETE']);
    await stepTo(page, info.project.name, 'building');
    await expect(s.locator('[data-structure-counts]')).toContainText('ב-3 קומות');
    // a floor of the tree (here: the ground floor, with units) offers no removal
    await s.locator('[data-structure-picture] [data-unit="u1"]').click();
    await stepTo(page, info.project.name, 'floor');
    await expect(s.locator('[data-floor-remove]')).toHaveCount(0);
  });

  test('the quick start shows its dry run on the picture and applies exactly it', async ({ page }, info) => {
    const mock = await install(page);
    const s = await openEditor(page);
    await stepTo(page, info.project.name, 'wizard');
    const per = s.locator('[data-stepper="per"]');
    await expect(per.locator('b')).toHaveText('2');
    await per.locator('[data-more]').click();
    await per.locator('[data-more]').click();
    await s.locator('[data-wizard-preview]').click();
    // RELEASE-2690-TRAIN: the press sends the dry run asynchronously - wait for it (read at once, it was not there yet on the runner:
    // `wiz.body` of undefined)
    await expect.poll(() => mock.calls.filter((c) => c.path.endsWith('/structure/wizard')).length).toBe(1);
    const wiz = mock.calls.find((c) => c.path.endsWith('/structure/wizard'))!;
    expect(wiz.body).toMatchObject({ per_floor: 4, numbering: 'keep', apply: false }); // a numbered building keeps its labels unless the user chooses
    await stepTo(page, info.project.name, 'building');
    await expect(s.locator('[data-plan-tags] [data-tag="plan.created"]')).toContainText('5 דירות חדשות');
    await expect(s.locator('[data-structure-picture] [data-m="new"]')).toHaveCount(5);
    await noScroll(page);
    await shot(page, `wizard-dry-run-${info.project.name}`);
    await stepTo(page, info.project.name, 'wizard');
    await s.locator('[data-wizard-apply]').click();
    await expect.poll(() => mock.calls.filter((c) => c.path.endsWith('/structure/wizard')).length).toBe(2);
    expect(mock.calls.filter((c) => c.path.endsWith('/structure/wizard'))[1].body).toMatchObject({ apply: true, revision: 'r1', plan: 'plan-1', per_floor: 4 });
    await stepTo(page, info.project.name, 'building');
    await expect(s.locator('[data-structure-note]')).toHaveText('המבנה נשמר');
    await expect(s.locator('[data-structure-counts]')).toContainText('12 דירות');
    await expect(s.locator('[data-structure-picture] [data-m="new"]')).toHaveCount(0);
    await noScroll(page);
  });

  test('a unit with cards is not removed without moving them; a hand-added unit takes a letter; rename and merge', async ({ page }, info) => {
    const mock = await install(page);
    const s = await openEditor(page);
    await stepTo(page, info.project.name, 'building');
    await s.locator('[data-structure-picture] [data-unit="u3"]').click();
    await stepTo(page, info.project.name, 'floor');
    await s.locator('[data-remove]').click();
    const stop = s.locator('[data-blocked="3"]');
    await expect(stop).toContainText('אי אפשר להסיר את דירה 3: יש שם 2 כרטיסי דייר');
    await expect(s.locator('[data-move-remove]')).toHaveAttribute('disabled', '');
    // a vacant unit takes no card: never offered as the place to move them (u6 is vacant, u7 is not)
    await expect(stop.locator('select[data-move-to] option[value="u6"]')).toHaveCount(0);
    await expect(stop.locator('select[data-move-to] option[value="u7"]')).toHaveCount(1);
    expect(mock.calls.filter((c) => c.method === 'DELETE')).toEqual([]);
    await noScroll(page);
    await shot(page, `remove-blocked-${info.project.name}`);
    await stop.locator('select[data-move-to]').selectOption('u4');
    await s.locator('[data-move-remove]').click();
    await expect.poll(() => mock.calls.filter((c) => c.method === 'DELETE').map((c) => c.query)).toEqual(['?revision=1&move_to=u4']);
    await expect(s.locator('[data-structure-note]')).toBeAttached();
    // a unit at the end of the floor: the last label with a letter, the neighbours untouched
    await s.locator('[data-stepper="floor"] [data-more]').click();
    await expect(s.locator('[data-unit-list] [data-cell="5א"]')).toBeVisible();
    expect(mock.calls.find((c) => c.path === 'tenants/units' && c.method === 'POST')!.body).toEqual({ floor_id: 'f1' }); // the type is the floor's or the building's default
    // rename keeps the unit (the same id); merge the next unit into this one after a second press
    await s.locator('[data-unit-list] [data-cell="4"]').click();
    await s.locator('[data-unit-name]').fill('4 גן');
    await s.locator('[data-rename]').click();
    await expect.poll(() => mock.calls.filter((c) => c.method === 'PATCH').map((c) => [c.path, c.body])).toEqual([['tenants/units/u4', { revision: 1, label: '4 גן' }]]);
    await s.locator('[data-unit-list] [data-cell="4 גן"]').click();
    await s.locator('[data-merge]').click();
    await expect(s.locator('[data-ask="merge"]')).toContainText('5');
    await s.locator('[data-ask-yes]').click();
    await expect.poll(() => mock.calls.filter((c) => c.path.endsWith('/merge')).map((c) => [c.path, (c.body as { into: string }).into])).toEqual([['tenants/units/u5/merge', 'u4']]);
    await noScroll(page);
  });

  test('the unit keeps its area in square metres for payments by size (TENANTS-PAY-BY-SIZE-2730)', async ({ page }, info) => {
    const mock = await install(page);
    await page.goto(url('/tenants/structure'));
    const s = screen(page);
    await stepTo(page, info.project.name, 'building');
    await s.locator('[data-structure-picture] [data-unit="u4"]').click();
    await stepTo(page, info.project.name, 'floor');
    const area = s.locator('input[data-unit-area]');
    await expect(area).toHaveValue('');
    const patches = () => mock.calls.filter((c) => c.method === 'PATCH').map((c) => c.body);
    await area.fill('12.345');
    await expect(s.locator('[data-area-save]')).toHaveAttribute('disabled', ''); // an sw-button: the attribute, as [data-move-remove] above
    await area.fill('85.5');
    await s.locator('[data-area-save]').click();
    await expect.poll(patches).toEqual([{ revision: 1, area_centi: 8550 }]);
    await expect(s.locator('[data-unit-type]')).toBeEnabled(); // the save has ended: its answer writes the field again
    await expect(area).toHaveValue('85.5');
    await noScroll(page);
    await area.fill('');
    await s.locator('[data-area-save]').click();
    await expect.poll(patches).toEqual([{ revision: 1, area_centi: 8550 }, { revision: 2, area_centi: null }]);
    await noScroll(page);
  });

  test('while a unit is saved its fields wait: nothing is typed that the answer would write over (SMALL-FINDINGS-2810)', async ({ page }, info) => {
    const mock = await install(page);
    let answer = () => {};
    const held = new Promise<void>((done) => { answer = done; });
    await page.route('**/api/v1/tenants/units/u4', async (r) => {
      await held;
      return r.fallback();
    });
    await page.goto(url('/tenants/structure'));
    const s = screen(page);
    await stepTo(page, info.project.name, 'building');
    await s.locator('[data-structure-picture] [data-unit="u4"]').click();
    await stepTo(page, info.project.name, 'floor');
    const [area, name] = [s.locator('input[data-unit-area]'), s.locator('input[data-unit-name]')];
    await area.fill('85.5');
    await area.press('Enter');
    for (const field of [area, name]) await expect(field).toHaveJSProperty('readOnly', true);
    await expect(area).toBeFocused();
    await page.keyboard.type('77');
    await expect(area).toHaveValue('85.5');
    answer();
    for (const field of [area, name]) await expect(field).toHaveJSProperty('readOnly', false);
    await expect(area).toHaveValue('85.5');
    await area.press('End');
    await page.keyboard.type('7');
    await expect(area).toHaveValue('85.57');
    expect(mock.calls.filter((c) => c.method === 'PATCH').map((c) => c.body)).toEqual([{ revision: 1, area_centi: 8550 }]);
  });

  /** The unit 4 on the floor's step, and its answers held until each is let go. */
  async function slowUnit(page: Page, project: string, second = false) {
    const mock = await install(page);
    if (second) await page.route('**/api/v1/tenants/summary', (r) => {
      const v = mock.summary();
      return json(r, { ...v, buildings: [...v.buildings, { ...v.buildings[0], id: 'b2', name: 'בניין הזית' }] });
    });
    const waiting: (() => void)[] = [];
    await page.route('**/api/v1/tenants/units/u4', async (r) => {
      await new Promise<void>((done) => { waiting.push(done); });
      return r.fallback();
    });
    await page.goto(url('/tenants/structure'));
    const s = screen(page);
    await stepTo(page, project, 'building');
    await s.locator('[data-structure-picture] [data-unit="u4"]').click();
    await stepTo(page, project, 'floor');
    return {
      s, mock, area: s.locator('input[data-unit-area]'), name: s.locator('input[data-unit-name]'),
      sent: () => mock.calls.filter((c) => c.method === 'PATCH').map((c) => c.body),
      answer: async () => { await expect.poll(() => waiting.length).toBe(1); waiting.pop()!(); },
    };
  }

  test('what is typed in one field of a unit stays while the other is saved, and is saved after it (STRUCTURE-SAVE-LOST-2820)', async ({ page }, info) => {
    const { s, area, name, sent, answer } = await slowUnit(page, info.project.name);
    await name.fill('4 גן');
    await area.fill('85.50');
    await s.locator('[data-area-save]').click();
    await expect(area).toHaveJSProperty('readOnly', true);
    await answer();
    await expect(area).toHaveJSProperty('readOnly', false);
    await expect(area, 'what was saved is drawn as it is stored').toHaveValue('85.5');
    await expect(name, 'the new name was not saved yet: it is still there').toHaveValue('4 גן');
    await area.fill('90');
    await s.locator('[data-rename]').click();
    await answer();
    await expect(name).toHaveJSProperty('readOnly', false);
    await expect(area).toHaveValue('90');
    await s.locator('[data-area-save]').click();
    await answer();
    await expect.poll(sent).toEqual([{ revision: 1, area_centi: 8550 }, { revision: 2, label: '4 גן' }, { revision: 3, area_centi: 9000 }]);
  });

  test('Enter in a field while the other field is saved is not dropped (STRUCTURE-SAVE-LOST-2820)', async ({ page }, info) => {
    const { area, name, sent, answer } = await slowUnit(page, info.project.name);
    await name.fill('4 גן');
    await area.fill('85.5');
    await area.press('Enter');
    await expect(name).toHaveJSProperty('readOnly', true);
    await name.press('Enter');
    await answer();
    await answer();
    await expect.poll(sent).toEqual([{ revision: 1, area_centi: 8550 }, { revision: 2, label: '4 גן' }]);
    await expect(name).toHaveJSProperty('readOnly', false);
    await expect(name).toHaveValue('4 גן');
    await expect(area).toHaveValue('85.5');
  });

  test('a save that waits is of the unit in which it was asked, and is not sent after a refusal (STRUCTURE-SAVE-LOST-2820)', async ({ page }, info) => {
    const { s, area, name, sent, answer } = await slowUnit(page, info.project.name, true);
    const pick = (key: string) => s.evaluate((el, k) => (el as unknown as { pickUnit: (key: string) => void }).pickUnit(k), key);
    await name.fill('4 גן');
    await area.fill('85.5');
    await area.press('Enter');
    await expect(name).toHaveJSProperty('readOnly', true);
    await name.press('Enter');
    // the answers are of this building: another one is not opened under them
    await expect(s.locator('[data-building-chooser]')).toHaveJSProperty('disabled', true);
    await pick('u5');
    await expect(name).toHaveValue('5');
    await answer();
    await answer();
    await expect.poll(sent).toEqual([{ revision: 1, area_centi: 8550 }, { revision: 2, label: '4 גן' }]);
    await expect(name).toHaveJSProperty('readOnly', false);
    await expect(name, 'the unit that was chosen since stays, with its own name').toHaveValue('5');
    await expect(s.locator('[data-building-chooser]')).toHaveJSProperty('disabled', false);

    // a refusal of the first: the second is not sent, and is not lost
    await pick('u4');
    await expect(name).toHaveValue('4 גן');
    await page.route('**/api/v1/tenants/units/u4', async (r) => {
      await new Promise((done) => setTimeout(done, 1500));
      return json(r, { code: 'internal', user_message: 'השמירה נכשלה', retryable: false, correlation_id: 'm', details: {} }, 500);
    });
    await name.fill('4 גינה');
    await area.fill('90');
    await area.press('Enter');
    await expect(name).toHaveJSProperty('readOnly', true);
    await name.press('Enter');
    await expect(name).toHaveJSProperty('readOnly', false);
    await expect(s.locator('[data-structure-note]')).toContainText('השמירה נכשלה');
    await expect(name).toHaveValue('4 גינה');
    await expect(area).toHaveValue('90');
    expect(sent()).toHaveLength(2);
  });

  /** Somebody else gives unit 4 a name while a save of this screen runs: its answer carries that name. */
  const renamedMeanwhile = (mock: Mock) => { mock.unit('u4')!.u.label = '4ב'; };

  test('a save that waits does not write over what somebody else changed in that field meanwhile (STRUCTURE-SAVE-LOST-2820)', async ({ page }, info) => {
    const { s, mock, area, name, sent, answer } = await slowUnit(page, info.project.name);
    await name.fill('4 גן');
    await area.fill('85.5');
    await area.press('Enter');
    await expect(name).toHaveJSProperty('readOnly', true);
    await name.press('Enter');
    renamedMeanwhile(mock);
    await answer();
    await expect(name).toHaveJSProperty('readOnly', false);
    await expect(name, 'the name of somebody else is shown').toHaveValue('4ב');
    await expect(area).toHaveValue('85.5');
    await expect(s.locator('[data-structure-note]')).toContainText('המבנה השתנה בינתיים');
    expect(sent(), 'the name that waited was not sent').toEqual([{ revision: 1, area_centi: 8550 }]);
  });

  test('a typed name does not stay over a new name of somebody else, and a waiting save keeps the words about it (STRUCTURE-SAVE-LOST-2820)', async ({ page }, info) => {
    const { s, mock, area, name, sent, answer } = await slowUnit(page, info.project.name);
    await name.fill('4 גן');
    await area.fill('85.5');
    await s.evaluate((el) => { (el as unknown as { setType: (c: { vacant: boolean }) => void }).setType({ vacant: false }); });
    await expect(name).toHaveJSProperty('readOnly', true);
    await area.press('Enter');
    renamedMeanwhile(mock);
    await answer();
    await answer();
    await expect(name).toHaveJSProperty('readOnly', false);
    await expect(name).toHaveValue('4ב');
    await expect(area).toHaveValue('85.5');
    await expect(s.locator('[data-structure-note]')).toContainText('המבנה השתנה בינתיים');
    expect(sent()).toEqual([{ revision: 1, vacant: false }, { revision: 2, area_centi: 8550 }]);
  });

  test('a waiting save that is not sent names its unit when another one is on the screen (STRUCTURE-SAVE-LOST-2820)', async ({ page }, info) => {
    const { s, mock, area, name, sent, answer } = await slowUnit(page, info.project.name);
    await name.fill('4 גן');
    await area.fill('85.5');
    await area.press('Enter');
    await expect(name).toHaveJSProperty('readOnly', true);
    await name.press('Enter');
    await s.evaluate((el) => { (el as unknown as { pickUnit: (key: string) => void }).pickUnit('u5'); });
    await expect(name).toHaveValue('5');
    renamedMeanwhile(mock);
    await answer();
    await expect(name).toHaveJSProperty('readOnly', false);
    await expect(name).toHaveValue('5');
    await expect(s.locator('[data-structure-note]'), 'which unit it was').toContainText(/4ב: .*המבנה השתנה בינתיים/);
    expect(sent()).toEqual([{ revision: 1, area_centi: 8550 }]);
  });

  test('a merge that changes the area of a unit does not say that somebody else did (STRUCTURE-SAVE-LOST-2820)', async ({ page }, info) => {
    const { s, mock, area } = await slowUnit(page, info.project.name);
    await area.fill('85.5');
    mock.unit('u4')!.u.area = 12000; // what the unit has once the next one is part of it
    await s.locator('[data-merge]').click();
    await s.locator('[data-ask-yes]').click();
    await expect.poll(() => mock.calls.filter((c) => c.path.endsWith('/merge')).length).toBe(1);
    await expect(area).toHaveValue('120');
    await expect(s.locator('[data-structure-note]')).not.toContainText('המבנה השתנה בינתיים');
    await expect(s.locator('[data-structure-note]')).toContainText('5');
  });

  test('after a refusal both fields are kept with their unit, and the unit that was chosen since stays (STRUCTURE-SAVE-LOST-2820)', async ({ page }, info) => {
    const { s, area, name } = await slowUnit(page, info.project.name);
    const pick = (key: string) => s.evaluate((el, k) => (el as unknown as { pickUnit: (key: string) => void }).pickUnit(k), key);
    let refuse = () => {};
    const held = new Promise<void>((done) => { refuse = done; });
    await page.route('**/api/v1/tenants/units/u4', async (r) => {
      await held;
      return json(r, { code: 'internal', user_message: 'השמירה נכשלה', retryable: false, correlation_id: 'm', details: {} }, 500);
    });
    await name.fill('4 גן');
    await area.fill('85.5');
    await area.press('Enter');
    await expect(name).toHaveJSProperty('readOnly', true);
    await name.press('Enter');
    await pick('u5');
    await expect(name).toHaveValue('5');
    refuse();
    await expect(name).toHaveJSProperty('readOnly', false);
    await expect(name, 'the screen does not jump to another unit').toHaveValue('5');
    await expect(s.locator('[data-structure-note]'), 'whose save it was').toContainText(/4.*: .*השמירה נכשלה/);
    await pick('u4');
    await expect(name).toHaveValue('4 גן');
    await expect(area).toHaveValue('85.5');
  });

  test('the file import shows what will be created and the rows with errors, and saves only on the press', async ({ page }, info) => {
    const mock = await install(page);
    const s = await openEditor(page);
    await s.locator('[data-structure-mode] [data-mode="import"]').click();
    await expect(s.locator('tenants-import [data-import-floor-word]')).toHaveValue('קומה');
    await s.locator('tenants-import input[data-import-input]').setInputFiles({ name: 'דיירים.csv', mimeType: 'text/csv', buffer: Buffer.from('קומה,דירה,שם,טלפון\n3,31,נועה,0501111141\n', 'utf8') });
    await expect.poll(() => mock.calls.filter((c) => c.path === 'tenants/import/preview').map((c) => c.query)).toEqual(['?building_id=b1&floor_word=%D7%A7%D7%95%D7%9E%D7%94']);
    const imp = s.locator('tenants-import');
    if (phone(info.project.name)) await imp.locator('[data-import-steps] [data-step-key="file"]').click();
    await expect(imp.locator('[data-import-row]')).toHaveCount(4);
    await expect(imp.locator('[data-import-row="4"]')).toContainText('קומה לא מזוהה');
    await expect(imp.locator('[data-import-row="2"]')).toContainText('••••••41');
    await expect(imp.locator('[data-import-row="2"] [data-import-depends]')).toHaveText('צירוף אל דירה 32, יצירה בשורה 3'); // TENANTS-IMPORT-SAME-FILE-UNITS-2730
    await expect(imp.locator('[data-import-row="3"] [data-import-depends]')).toHaveCount(0);
    await expect(imp.locator('[data-column=""]')).toContainText('הערה');
    expect(mock.calls.filter((c) => c.path === 'tenants/import/apply')).toEqual([]);
    await noScroll(page);
    await shot(page, `import-file-${info.project.name}`);
    if (phone(info.project.name)) await imp.locator('[data-import-steps] [data-step-key="building"]').click();
    await expect(imp.locator('[data-import-building] [data-m="new"]')).toHaveCount(2);
    if (phone(info.project.name)) await imp.locator('[data-import-steps] [data-step-key="will"]').click();
    await expect(imp.locator('[data-will="errors"] b.n')).toHaveText('2');
    await expect(imp.locator('[data-will="floors"] b.n')).toHaveText('1');
    await noScroll(page);
    await shot(page, `import-will-${info.project.name}`);
    const download = page.waitForEvent('download');
    await imp.locator('[data-import-errors]').click();
    expect((await download).suggestedFilename()).toBe('שגיאות-ייבוא-בניין-הדקל.csv');
    await imp.locator('[data-import-save]').click();
    await expect.poll(() => mock.calls.filter((c) => c.path === 'tenants/import/apply').map((c) => c.body)).toEqual([{ plan_id: 'imp-1' }]);
    await expect(imp.locator('[data-import-note]')).toHaveText('הייבוא נשמר.');
  });

  test('the file import offers its template in Excel and CSV, in the screen language', async ({ page }, info) => {
    // TENANTS-IMPORT-TEMPLATE-2740: the guidance line points to the template; each button downloads the server's file for this building
    const mock = await install(page);
    await page.goto(url('/tenants/structure'));
    const s = screen(page);
    await s.locator('[data-structure-mode] [data-mode="import"]').click();
    const imp = s.locator('tenants-import');
    await expect(imp.locator('[data-import-file] .hint').first()).toContainText('בתבנית להורדה');
    await expect(imp.locator('[data-import-template="xlsx"]')).toBeVisible();
    await expect(imp.locator('[data-import-template="csv"]')).toBeVisible();
    await noScroll(page);
    await shot(page, `import-template-${info.project.name}`);
    let download = page.waitForEvent('download');
    await imp.locator('[data-import-template="xlsx"]').click();
    expect((await download).suggestedFilename()).toBe('תבנית-ייבוא-בניין-הדקל.xlsx');
    download = page.waitForEvent('download');
    await imp.locator('[data-import-template="csv"]').click();
    expect((await download).suggestedFilename()).toBe('תבנית-ייבוא-בניין-הדקל.csv');
    expect(mock.calls.filter((c) => c.path === 'tenants/import/template').map((c) => [c.method, c.query])).toEqual([
      ['GET', '?building_id=b1&format=xlsx&lang=he'], ['GET', '?building_id=b1&format=csv&lang=he']]);
    expect(mock.calls.filter((c) => c.path.startsWith('tenants/import/') && c.path !== 'tenants/import/template')).toEqual([]);
  });

  test('commercial wording: units and contact cards', async ({ page }, info) => {
    await install(page, MANAGER, 'commercial');
    const s = await openEditor(page);
    await expect(s.locator('.sub')).toContainText('יחידות מוגדרות כאן');
    await stepTo(page, info.project.name, 'building');
    await expect(s.locator('[data-structure-counts]')).toContainText('7 יחידות');
    await s.locator('[data-structure-picture] [data-unit="u3"]').click();
    await stepTo(page, info.project.name, 'floor');
    await s.locator('[data-remove]').click();
    await expect(s.locator('[data-blocked="3"]')).toContainText('כרטיסי אנשי קשר');
    await noScroll(page);
    await shot(page, `commercial-${info.project.name}`);
  });

  test('the chairperson has the tab and sees the structure read-only (owner answer Q23)', async ({ page }, info) => {
    const mock = await install(page, CHAIR, 'residential');
    const s = await openEditor(page);
    // RELEASE-2690-TRAIN: row PAY's tab joins the row for the chairperson (tenants.committee is one of the payments tab's permissions)
    if (!phone(info.project.name)) await expect(page.locator('sw-app sw-tabs[data-area-tabs]').first().locator('[role="tab"]')).toHaveText(['דיירים', 'מבנה הבניין', 'תשלומים', 'לוח הודעות']);
    await expect(s.locator('[data-wizard-preview]')).toHaveCount(0);
    await expect(s.locator('[data-structure-mode]')).toHaveCount(0);
    await stepTo(page, info.project.name, 'floor');
    await expect(s.locator('[data-structure-readonly]')).toContainText('צפייה בלבד');
    expect(mock.calls.filter((c) => c.method !== 'GET')).toEqual([]);
    await noScroll(page);
    await shot(page, `chair-read-only-${info.project.name}`);
  });

  test('a committee member has no structure tab and its address opens a tab he is offered', async ({ page }) => {
    const mock = await install(page, COMMITTEE);
    await page.goto(url('/tenants/structure'));
    await expect(page).toHaveURL(/#\/tenants\/residents$/);
    await expect(page.locator('sw-app a[href="#/tenants/structure"]')).toHaveCount(0);
    expect(mock.calls.filter((c) => c.path.includes('structure/editor'))).toEqual([]);
  });
});
