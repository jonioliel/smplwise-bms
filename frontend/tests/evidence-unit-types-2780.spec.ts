import { test, expect, type Locator, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installGeneratorMock, url } from './generator-mocks';
import { expectNoSidewaysScroll } from './helpers/no-sideways-scroll';
import { BUILTIN, named, ownType, unitTypes, type MockType } from './helpers/unit-types';

// UNIT-TYPES-2780 (docs/changes/UNIT-TYPES-2780.md): what a unit is called - on the REAL build against a small stateful mock of the
// routes, in a mixed building (apartments, shops, a hotel floor, a leased floor, storerooms, parking): the unit card's type and its
// vacant state, the type of new units per building and floor, the change of many units at once, the import's unknown words (map, create,
// leave out), and the list of types in the settings (add, rename, back to the product's name, translate, remove with a replacement).
// Then the same screens with extreme data: 30 types, a name of the full length, an English name, a unit's number of 40 characters.
// Nothing scrolls on desktop 1440x900, tablet 1024x768 and phone 390x844. Invented data only. The server's rules are
// smplwise_vms/backend/tests/test_unit_types_2780.py.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-unit-types-2780.spec.ts --workers=2
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/design/evidence/UNIT-TYPES-2780');
const NOW = '2026-12-22T08:00:00Z';
const PERMS = ['tenants.view', 'tenants.manage', 'tenants.structure', 'tenants.configure', 'system.configure', 'notices.view'];
type U = { id: string; label: string; type: string | null; vacant?: boolean; cards: number; revision: number };
type F = { id: string; name: string; level: number; def: string | null; units: U[] };
type Call = { method: string; path: string; body: Record<string, unknown>; query: string };

const LONG = 'מרפאה לכירורגיית פה ולסת'; // 24 characters, the longest name a type may have
const EXTREME: MockType[] = [
  ...BUILTIN, ownType('t_long', LONG, 'מרפאות כירורגיה פה ולסת', 'office', 'medical'), ownType('t_en', 'Penthouse Suite', 'Penthouse Suites', 'apartment', 'star'),
  ownType('t_two', 'גג', 'גגות', 'storage', 'box'),
  ...Array.from({ length: 19 }, (_, i) => ownType(`t_${String.fromCharCode(97 + i)}`, `סטודיו ${'אבגדהוזחטיכלמנסעפצק'[i]}`, `סטודיואים ${'אבגדהוזחטיכלמנסעפצק'[i]}`, 'shop', 'cup')),
];

class Mock {
  calls: Call[] = [];
  rev = 1;
  seq = 1;
  def: string | null = null;
  floors: F[];
  constructor(public types: MockType[], extreme = false, floorCount = 5) {
    const u = (id: string, label: string, type: string | null, cards = 0, vacant = false): U => ({ id, label, type, cards, vacant, revision: 1 });
    this.floors = [
      { id: 'f0', name: 'קרקע', level: 0, def: 'shop', units: [u('s1', '1', 'shop', 1), u('s2', '12א', 'shop', 1), u('s3', '3', 'shop', 0, true)] },
      { id: 'f1', name: 'קומה 1', level: 1, def: null, units: [u('a1', '1', 'apartment', 2), u('a2', '2', 'apartment', 1), u('a3', '3', 'apartment'), u('a4', '4', 'apartment', 1)] },
      { id: 'f2', name: 'קומה 2', level: 2, def: 'room', units: Array.from({ length: 14 }, (_, i) => u(`r${i}`, String(201 + i), 'room', i % 3 === 0 ? 1 : 0)) },
      { id: 'f3', name: 'קומה 3', level: 3, def: 'floor', units: [u('l1', '3', 'floor', 1)] },
      { id: 'fm1', name: 'מרתף', level: -1, def: 'parking', units: [u('p1', '1', 'parking', 1), u('p2', '2', 'parking'), u('p3', '3', 'parking'), u('m1', '1', 'storage'), u('m2', '2', 'storage')] },
    ];
    if (extreme) {
      this.floors[1].units[0] = u('a1', 'אגף מערבי עליון כניסה ראשית מספר 1234567', 't_long', 1);
      this.floors[1].units[1] = u('a2', 'PH-1', 't_en', 1);
      this.floors[1].units[2] = u('a3', '7', 't_two');
      this.floors[2].units = Array.from({ length: 58 }, (_, i) => u(`r${i}`, String(201 + i), EXTREME[i % EXTREME.length].key));
      for (let l = 4; l < floorCount; l += 1) this.floors.push({ id: `f${l}`, name: l % 4 ? `קומה ${l}` : `קומת מגורים ומשרדים משותפת ${l}`, level: l, def: null, units: [u(`x${l}`, String(l), 'apartment')] });
    }
  }
  base(type: string | null) {
    return this.types.find((t) => t.key === type)?.base ?? 'apartment';
  }
  editor() {
    const floors = [...this.floors].sort((a, b) => a.level - b.level);
    const all = floors.flatMap((f) => f.units);
    return named({
      building_id: 'b1', building_name: 'מגדל הדקל', site_kind: 'residential', revision: `r${this.rev}`, can_edit: true, can_manage: true, units: all.length,
      cards: all.reduce((n, u) => n + u.cards, 0), default_type: this.def, fallback_type: 'apartment',
      floors: floors.map((f) => ({ id: f.id, name: f.name, level: f.level, cards: f.units.reduce((m, u) => m + u.cards, 0), removable: false, default_type: f.def,
        units: f.units.map((u, i) => ({ id: u.id, floor_id: f.id, label: u.label, kind: u.vacant ? 'vacant' : this.base(u.type), type: u.type, entrance: '', sort_order: i, cards: u.cards,
          state: u.cards ? 'occupied' : u.vacant ? 'vacant' : 'empty', revision: u.revision, area_centi: null })) })),
      limits: { per_floor: 60, add_floors: 100, level_min: -10, level_max: 200, label_max: 40, import_bytes: 983040, import_rows: 5000 },
    }, 'apartment', this.types);
  }
  list() {
    const all = this.floors.flatMap((f) => f.units);
    return unitTypes(this.types.map((t) => ({ ...t, units: all.filter((u) => u.type === t.key).length })));
  }
  summary() {
    const n = this.floors.reduce((s, f) => s + f.units.length, 0);
    return {
      kind: 'residential',
      buildings: [{ id: 'b1', name: 'מגדל הדקל', site_id: 's1', site_name: 'אתר לדוגמה', kind: 'residential', floors: this.floors.length, units: n, cards: 9, committee: false, can_manage: true, sees_phones: false }],
      can: { view: true, manage: true, structure: true, phones: false, file: false, file_export: false, reveal: false, messages_send: false, messages_urgent: false, receipts: false, inbox: false,
        inbox_committee: false, payments_view: false, payments_manage: false, committee: false, configure: true },
    };
  }
  /** The import: two words nobody knows until `kind_map` (or a new type of that name) answers them. */
  preview(map: Record<string, string>) {
    const known = (w: string) => map[w] ?? this.types.find((t) => t.one.he === w)?.key ?? null;
    const row = (n: number, unit: string, type: string | null) => ({ row: n, floor: '4', unit, name: '', phone_masked: null, role: null, warnings: [], creates: type ? ['unit'] : [],
      action: type ? 'create' : 'error', errors: type ? [] : ['kind_unknown'], ...(type ? { type } : {}) });
    const rows = [row(2, '401', 'apartment'), row(3, '402', known('קליניקה')), row(4, '403', known('קליניקה')), row(5, '404', known('חנויות קטנות'))];
    const good = rows.filter((r) => !r.errors.length);
    return named({
      plan_id: `imp-${this.calls.length}`, expires_in: 1800, building_id: 'b1', file: { kind: 'csv', rows: 4, sheet: null },
      columns: [{ header: 'קומה', field: 'floor' }, { header: 'יחידה', field: 'unit' }, { header: 'סוג', field: 'kind' }],
      totals: { rows: 4, floors_new: 1, units_new: good.length, cards_new: 0, cards_updated: 0, unchanged: 0, errors: 4 - good.length, links: 0, areas: 0 },
      needs: { structure: true, cards: false, phones: false }, can_apply: true, floors_new: [{ level: 4, name: 'קומה 4' }],
      units_new: good.map((r) => ({ level: 4, label: r.unit, kind: this.base((r as { type?: string }).type ?? null), type: (r as { type?: string }).type })),
      unknown_kinds: [{ word: 'קליניקה', rows: 2, type: known('קליניקה'), suggestion: null }, { word: 'חנויות קטנות', rows: 1, type: known('חנויות קטנות'), suggestion: 'shop' }].filter((u) => map[u.word] || !u.type),
      rows, rows_shown: 4,
    }, 'apartment', this.types);
  }
  handle(route: Route) {
    const req = route.request();
    const u = new URL(req.url());
    const p = u.pathname.replace(/^.*\/api\/v1\//, '');
    const m = req.method();
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    let b: Record<string, unknown> = {};
    if (m !== 'GET' && !p.includes('import/preview')) b = (req.postDataJSON() as Record<string, unknown> | null) ?? {};
    if (m !== 'GET') this.calls.push({ method: m, path: p, body: b, query: u.search });
    const units = () => this.floors.flatMap((f) => f.units);
    if (p === 'tenants/summary') return json(this.summary());
    if (p === 'tenants/buildings/b1/structure/editor') return json(this.editor());
    if (p === 'tenants/unit-types' && m === 'GET') return json(this.list());
    if (p === 'tenants/unit-types' && m === 'POST') {
      if (this.types.some((t) => t.one.he === b.name)) return json({ code: 'tenants_unit_type_taken', user_message: 'השם הזה כבר בשימוש.', retryable: false, correlation_id: 'm', details: { field: 'name' } }, 409);
      const key = `t_new${this.seq++}`;
      this.types.push(ownType(key, String(b.name), String(b.plural || b.name), String(b.base), String(b.icon)));
      return json({ ...this.list(), key, moved: 0 }, 201);
    }
    const type = /^tenants\/unit-types\/(.+)$/.exec(p);
    if (type) {
      const i = this.types.findIndex((t) => t.key === type[1]);
      const t = this.types[i];
      if (m === 'PATCH') {
        const own = String(b.name || '') || BUILTIN.find((x) => x.key === t.key)?.one.he || '';
        this.types[i] = { ...t, one: { ...t.one, he: own }, many: { ...t.many, he: String(b.plural || '') || BUILTIN.find((x) => x.key === t.key)?.many.he || own }, icon: String(b.icon),
          own: b.name ? { he: { one: own, many: String(b.plural || own) } } : {}, revision: t.revision + 1 };
        return json({ ...this.list(), key: t.key, moved: 0 });
      }
      const to = u.searchParams.get('replace_with');
      const moved = units().filter((x) => x.type === t.key);
      for (const x of moved) x.type = to;
      this.types.splice(i, 1);
      return json({ ...this.list(), key: t.key, moved: moved.length });
    }
    if (p === 'tenants/buildings/b1/unit-type-defaults') {
      if ('building' in b) this.def = b.building as string | null;
      for (const [id, v] of Object.entries((b.floors as Record<string, string | null>) ?? {})) this.floors.find((f) => f.id === id)!.def = v;
      return json(this.editor());
    }
    if (p === 'tenants/units/type') {
      const ids = b.unit_ids as string[];
      let changed = 0;
      for (const x of units().filter((y) => ids.includes(y.id))) {
        const was = `${x.type}${!!x.vacant}`;
        if (b.type) x.type = b.type as string;
        if ('vacant' in b) x.vacant = b.vacant as boolean;
        if (`${x.type}${!!x.vacant}` !== was) changed += 1;
      }
      this.rev += 1;
      return json({ changed, structure: this.editor() });
    }
    const unit = /^tenants\/units\/([^/]+)$/.exec(p);
    if (unit && m === 'PATCH') {
      const x = units().find((y) => y.id === unit[1])!;
      Object.assign(x, { ...('type' in b ? { type: b.type } : {}), ...('vacant' in b ? { vacant: b.vacant } : {}), ...('label' in b ? { label: b.label } : {}), revision: x.revision + 1 });
      this.rev += 1;
      const floor = this.editor().floors.find((f) => f.units.some((y) => y.id === x.id))!;
      return json({ unit: floor.units.find((y) => y.id === x.id), structure: this.editor() });
    }
    if (p === 'tenants/import/preview') return json(this.preview(JSON.parse(u.searchParams.get('kind_map') ?? '{}') as Record<string, string>));
    if (p === 'tenants/settings') {
      return json({ revision: 3, switches: { enabled: true, gate_enabled: true, gate_prefix: 'home', gate_browser: true }, values: { 'site.kind': 'residential' }, buildings: {},
        schema: [{ key: 'site.kind', default: 'residential', type: 'choice', who: 'sys', per_building: true, choices: ['residential', 'commercial', 'mixed'] }],
        can: { mgmt: true, sys: true, mgmt_buildings: ['b1'] }, places: [{ id: 'b1', name: 'מגדל הדקל', site_name: 'אתר לדוגמה' }] });
    }
    return json({ code: 'not_found', user_message: 'x', retryable: false, correlation_id: 'm', details: {} }, 404);
  }
}

async function install(page: Page, o: { types?: MockType[]; extreme?: boolean; floors?: number; lang?: 'en' } = {}): Promise<Mock> {
  const mock = new Mock([...(o.types ?? [...BUILTIN, ownType('t_clinic', 'קליניקה', 'קליניקות', 'office', 'medical', ['Clinic', 'Clinics'])])], o.extreme, o.floors);
  await page.clock.setFixedTime(new Date(NOW));
  await installGeneratorMock(page, { perms: PERMS, count: 0, modules: { tickets: false, notices: true, tenants: true, tenants_kind: 'residential' } as unknown as { tickets: boolean } });
  if (o.lang) {
    await page.addInitScript(() => { try { localStorage.setItem('sw.ui.lang', 'en'); } catch { /* about:blank has no storage */ } });
    await page.route('**/api/v1/me/prefs', (route) => route.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ prefs: { 'ui.lang': 'en' }, stored: ['ui.lang'], updated_at: null }) }));
  }
  await page.route('**/api/v1/tenants/**', (route) => mock.handle(route));
  return mock;
}

/** Neither the page nor the shell's scroller scrolls (the control-screen rule). */
async function noScroll(page: Page, what: string) {
  const o = await page.evaluate(async () => {
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const doc = document.scrollingElement as HTMLElement;
    const main = document.querySelector('sw-app')?.shadowRoot?.querySelector('main') as HTMLElement | null;
    return { docY: doc.scrollHeight - doc.clientHeight, docX: doc.scrollWidth - doc.clientWidth, mainY: main ? main.scrollHeight - main.clientHeight : 0 };
  });
  expect.soft(o, `${what}: nothing scrolls`).toEqual({ docY: 0, docX: 0, mainY: 0 });
  await expectNoSidewaysScroll(page, what);
}
const phone = (name: string) => name === 'mobile';
const structure = (page: Page) => page.locator('sw-app tenants-index tenants-structure');
const settings = (page: Page) => page.locator('sw-app system-tenants tenants-unit-types');
const shot = (page: Page, project: string, name: string) => page.screenshot({ path: path.join(OUT, `${name}-${project}.png`) });

async function openStructure(page: Page) {
  await page.goto(url('/tenants/structure'));
  await expect(structure(page).locator('[data-structure-picture]')).toBeVisible({ timeout: 30_000 });
  return structure(page);
}
async function openTypes(page: Page) {
  await page.goto(url('/system/tenants?group=types'));
  await expect(settings(page).locator('[data-type-row]').first()).toBeVisible({ timeout: 30_000 });
  return settings(page);
}
/** The row of a type, on whichever page of the list it stands (a low screen shows fewer rows). */
async function typeRow(s: Locator, key: string): Promise<Locator> {
  const row = s.locator(`[data-type-row="${key}"]`);
  const pager = s.locator('[data-types-pager]');
  await expect(s.locator('[data-type-row]').first()).toBeVisible();
  // the pager leaves the page when a removed type brings the list back to one page: a button that is gone is a button that is off
  const on = async (button: string) => (await pager.count()) > 0 && (await pager.locator(button).isEnabled({ timeout: 2000 }).catch(() => false));
  while (await on('[data-pager-prev]')) await pager.locator('[data-pager-prev]').click();
  while (!(await row.count()) && (await on('[data-pager-next]'))) await pager.locator('[data-pager-next]').click();
  await expect(row).toHaveCount(1);
  return row;
}
const writes = (mock: Mock) => mock.calls.map((c) => [c.method, c.path.replace('tenants/', ''), c.body]);

test.describe('UNIT-TYPES-2780 the structure editor', () => {
  test.beforeAll(() => fs.mkdirSync(OUT, { recursive: true }));

  test('a mixed building: every unit by its own name, a type and the vacant state in the unit card', async ({ page }, info) => {
    const mock = await install(page);
    const s = await openStructure(page);
    if (phone(info.project.name)) await s.locator('[data-structure-steps] [data-step-key="building"]').click();
    const pic = s.locator('[data-structure-picture]');
    await expect(s.locator('[data-structure-counts]')).toContainText('27 יחידות'); // a mixed building has no "apartments"
    await expect(pic.locator('[data-unit="s2"]')).toHaveAttribute('aria-label', /^חנות 12א, קרקע/);
    await expect(pic.locator('[data-unit="s3"]')).toHaveAttribute('aria-label', 'חנות 3, קרקע · ריקה');
    await expect(pic.locator('.legend')).toContainText('קומה'); // the office kind is told by the type in use
    await noScroll(page, 'the picture');
    await shot(page, info.project.name, '01-structure-building');
    await pic.locator('[data-unit="r1"]').click();
    if (phone(info.project.name)) await s.locator('[data-structure-steps] [data-step-key="floor"]').click();
    const card = s.locator('[data-cell-edit="202"]');
    await expect(card.locator('select[data-unit-type]')).toHaveValue('room');
    await expect(card.locator('select[data-unit-type] option')).toHaveCount(9);
    // a phone opens the card in the list's place: its name stands in the card's title
    const name = s.locator('[data-unit-list] [data-cell="202"], [data-unit-title]').first();
    await expect(name).toContainText('חדר 202');
    await noScroll(page, 'the unit card');
    await shot(page, info.project.name, '02-structure-unit');
    await card.locator('select[data-unit-type]').selectOption('t_clinic');
    await expect(name).toContainText('קליניקה 202');
    await card.locator('[data-vacant]').click();
    await expect(card.locator('[data-vacant]')).toHaveAttribute('aria-pressed', 'true');
    await expect(card.locator('select[data-unit-type]')).toHaveValue('t_clinic'); // a vacant unit keeps its type
    expect(writes(mock)).toEqual([['PATCH', 'units/r1', { revision: 1, type: 't_clinic' }], ['PATCH', 'units/r1', { revision: 2, vacant: true }]]);
  });

  test('the type of new units, and one change of many units', async ({ page }, info) => {
    const mock = await install(page);
    const s = await openStructure(page);
    await s.locator('[data-structure-mode] [data-mode="types"]').click();
    const t = s.locator('tenants-structure-types');
    const step = async (k: 'many' | 'defaults') => { if (await t.locator('[data-type-steps]').isVisible()) await t.locator(`[data-type-steps] [data-step-key="${k}"]`).click(); };
    await step('defaults');
    await expect(t.locator('select[data-type-of="building"]')).toHaveValue('');
    await expect(t.locator('select[data-type-of="building"] option').first()).toHaveText('רגיל: דירה');
    await expect(t.locator('select[data-type-of="f2"]')).toHaveValue('room');
    await noScroll(page, 'the defaults');
    await shot(page, info.project.name, '03-types-defaults');
    await t.locator('select[data-type-of="f1"]').selectOption('office');
    await expect(t.locator('[data-type-note]')).toHaveText('ברירת המחדל נשמרה.');
    await step('many');
    await expect(t.locator('[data-type-apply]')).toHaveAttribute('disabled', '');
    await t.locator('select[data-type-floor-pick]').selectOption('f1');
    await t.locator('[data-type-all]').click();
    await expect(t.locator('[data-type-chosen]')).toHaveText('נבחרו 4');
    await t.locator('[data-unit="4"]').click(); // one out
    await t.locator('select[data-type-floor-pick]').selectOption('f0'); // the choice stays while the floors turn
    await t.locator('[data-unit="12א"]').click();
    await t.locator('select[data-type-to]').selectOption('office');
    await noScroll(page, 'the change of many units');
    await shot(page, info.project.name, '04-types-many');
    await expect(t.locator('[data-type-apply]')).toContainText('שינוי 4 יחידות');
    await t.locator('[data-type-apply]').click();
    await expect(t.locator('[data-type-note]')).toHaveText('השתנו 4 יחידות.');
    expect(writes(mock)).toEqual([['PUT', 'buildings/b1/unit-type-defaults', { floors: { f1: 'office' } }], ['POST', 'units/type', { unit_ids: ['a1', 'a2', 'a3', 's2'], type: 'office', revision: 'r1' }]]);
    await noScroll(page, 'after the change');
  });

  test('an import with unknown types: map one, create one, and only then save', async ({ page }, info) => {
    const mock = await install(page, { types: [...BUILTIN] });
    const s = await openStructure(page);
    await s.locator('[data-structure-mode] [data-mode="import"]').click();
    const imp = s.locator('tenants-import');
    await imp.locator('input[data-import-input]').setInputFiles({ name: 'units.csv', mimeType: 'text/csv', buffer: Buffer.from('קומה,יחידה,סוג\n4,401,דירה\n', 'utf8') });
    const box = imp.locator('[data-import-words]');
    await expect(box.locator('[data-word]')).toHaveCount(2);
    await expect(imp.locator('[data-import-save]')).toHaveAttribute('disabled', '');
    await expect(box.locator('[data-word="חנויות קטנות"] option').nth(1)).toHaveText('אולי חנות');
    await noScroll(page, 'the unknown types');
    await shot(page, info.project.name, '05-import-unknown');
    await box.locator('[data-word="חנויות קטנות"] select').selectOption('shop');
    await expect(imp.locator('[data-will="units"] b.n')).toHaveText('2');
    await box.locator('[data-word="קליניקה"] select').selectOption('-new');
    await imp.locator('select[data-word-base]').selectOption('office');
    await noScroll(page, 'a type made from the import');
    await shot(page, info.project.name, '06-import-new-type');
    await imp.locator('[data-word-make-yes]').click();
    await expect(imp.locator('[data-will="units"] b.n')).toHaveText('4');
    await expect(imp.locator('[data-import-save]')).not.toHaveAttribute('disabled', '');
    expect(mock.calls.filter((c) => c.path === 'tenants/unit-types').map((c) => [c.body.name, c.body.base])).toEqual([['קליניקה', 'office']]);
    expect(mock.calls.filter((c) => c.path === 'tenants/import/preview').length).toBe(3);
    if (phone(info.project.name)) await imp.locator('[data-import-steps] [data-step-key="file"]').click();
    await expect(imp.locator('[data-import-row="3"]')).toContainText('קליניקה 402');
  });
});

test.describe('UNIT-TYPES-2780 the types in the settings', () => {
  test.beforeAll(() => fs.mkdirSync(OUT, { recursive: true }));

  test('add a type, rename a built-in one and give it its name back, remove one with a replacement', async ({ page }, info) => {
    const mock = await install(page);
    const s = await openTypes(page);
    await noScroll(page, 'the types');
    await shot(page, info.project.name, '07-types-list');
    await expect(await typeRow(s, 't_clinic')).toContainText('קליניקה · קליניקות');
    await expect(await typeRow(s, 't_clinic')).toContainText('מתנהג כמו משרד');
    await expect((await typeRow(s, 'shop')).locator('[data-type-remove]')).toHaveCount(0); // a built-in type is never removed

    await s.locator('[data-type-add]').click();
    const dlg = s.locator('[data-type-dialog]');
    await expect(dlg.locator('[data-type-save]')).toHaveAttribute('disabled', '');
    await dlg.locator('input[data-f="name"]').fill('בית קפה');
    await dlg.locator('input[data-f="plural"]').fill('בתי קפה');
    await dlg.locator('select[data-f="base"]').selectOption('shop');
    await dlg.locator('[data-icon="cup"]').click();
    await dlg.locator('input[data-f="other-one"]').fill('Cafe');
    await expect(dlg.locator('[data-type-preview]')).toContainText('בית קפה 12');
    await noScroll(page, 'a new type');
    await shot(page, info.project.name, '08-type-new');
    await dlg.locator('[data-type-save]').click();
    await expect(dlg).toHaveCount(0);
    await expect(s.locator('[data-types-note]')).toHaveText('הסוג נשמר');
    expect(mock.calls[0].body).toMatchObject({ name: 'בית קפה', plural: 'בתי קפה', base: 'shop', icon: 'cup', names: { en: { one: 'Cafe', many: '' } } });

    await (await typeRow(s, 'shop')).locator('[data-type-edit]').click();
    await expect(dlg.locator('select[data-f="base"]')).toHaveCount(0); // what a built-in type behaves like never changes
    await dlg.locator('input[data-f="name"]').fill('בוטיק');
    await dlg.locator('[data-type-save]').click();
    await expect(await typeRow(s, 'shop')).toContainText('בוטיק');
    await (await typeRow(s, 'shop')).locator('[data-type-edit]').click();
    await dlg.locator('[data-type-original]').click();
    await dlg.locator('[data-type-save]').click();
    await expect(await typeRow(s, 'shop')).toContainText('חנות');

    mock.floors[1].units[0].type = 't_clinic';
    await page.reload();
    await (await typeRow(s, 't_clinic')).locator('[data-type-remove]').click();
    const drop = s.locator('[data-type-drop]');
    await expect(drop).toContainText('הסוג נמצא בשימוש: יחידה אחת');
    await expect(drop.locator('[data-type-drop-yes]')).toHaveAttribute('disabled', '');
    await shot(page, info.project.name, '09-type-remove');
    await drop.locator('select[data-f="instead"]').selectOption('office');
    await drop.locator('[data-type-drop-yes]').click();
    await expect(s.locator('[data-type-row="t_clinic"]')).toHaveCount(0);
    expect(mock.calls.at(-1)!.query).toBe('?revision=1&replace_with=office');
  });

  test('a refused name stays in the dialog with what the server says', async ({ page }) => {
    await install(page);
    const s = await openTypes(page);
    await s.locator('[data-type-add]').click();
    await s.locator('[data-type-dialog] input[data-f="name"]').fill('קליניקה');
    await s.locator('[data-type-dialog] [data-type-save]').click();
    await expect(s.locator('[data-type-dialog] [data-type-failure]')).toHaveText('השם הזה כבר בשימוש.');
    await expect(s.locator('[data-type-dialog] input[data-f="name"]')).toHaveValue('קליניקה');
  });
});

test.describe('UNIT-TYPES-2780 extreme data', () => {
  test.beforeAll(() => fs.mkdirSync(OUT, { recursive: true }));

  test('30 types, a name of 24 characters, an English name, a number of 40 characters, 24 floors: nothing scrolls or leaves its box', async ({ page }, info) => {
    await install(page, { types: EXTREME, extreme: true, floors: 24 });
    let s = await openTypes(page);
    await expect(s.locator('[data-types-pager]')).toBeVisible();
    await noScroll(page, '30 types');
    await shot(page, info.project.name, '10-extreme-types');
    await (await typeRow(s, 't_long')).locator('[data-type-edit]').click();
    await noScroll(page, 'the dialog of a long name');
    await shot(page, info.project.name, '11-extreme-dialog');

    s = await openStructure(page);
    if (phone(info.project.name)) await s.locator('[data-structure-steps] [data-step-key="building"]').click();
    await noScroll(page, 'the picture, extreme');
    await s.locator('[data-structure-mode] [data-mode="types"]').click();
    const t = s.locator('tenants-structure-types');
    await expect(t.locator('[data-type-units] .unit').first()).toBeVisible();
    await noScroll(page, 'the change of many units, extreme');
    await shot(page, info.project.name, '12-extreme-many');
    if (await t.locator('[data-type-steps]').isVisible()) {
      await t.locator('[data-type-steps] [data-step-key="defaults"]').click();
      await noScroll(page, 'the defaults, extreme');
      await shot(page, info.project.name, '13-extreme-defaults');
    }
  });

  test('the editor\'s pages follow the tabs settings: a dropdown, the order and a hidden page', async ({ page }, info) => {
    await install(page);
    await page.route('**/api/v1/settings', (route) => route.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ settings: { 'ui.design': 'a', 'ui.tabs_mode': 'dropdown', 'ui.tabs': { 'tenants.structure': { order: ['types', 'edit'], hidden: ['import'] } } }, can_edit: false }) }));
    const s = await openStructure(page);
    const row = s.locator('[data-structure-mode]');
    await expect(row.locator('[data-dropdown-chip]')).toContainText('עריכת המבנה');
    await row.locator('[data-dropdown-chip]').click();
    await expect(row.locator('.opt')).toHaveText(['סוגים', 'עריכת המבנה']);
    await shot(page, info.project.name, '16-pages-dropdown');
    await row.locator('.opt[data-id="types"]').click();
    await expect(s.locator('tenants-structure-types')).toBeVisible();
    await expect(row.locator('[data-dropdown-chip]')).toContainText('סוגים');
    await noScroll(page, 'the types page under a dropdown');
  });

  test('English: the names, the settings and the types mode', async ({ page }, info) => {
    await install(page, { lang: 'en' });
    const list = await openTypes(page);
    await expect(list.locator('[data-type-row="room"]')).toContainText('Room · Rooms');
    await noScroll(page, 'English types');
    await shot(page, info.project.name, '14-types-en');
    const s = await openStructure(page);
    await s.locator('[data-structure-mode] [data-mode="types"]').click();
    await expect(s.locator('[data-type-units] .unit').first()).toContainText(/^(Floor|Room|Clinic)/);
    await noScroll(page, 'English types mode');
    await shot(page, info.project.name, '15-types-mode-en');
  });
});
