import { test, expect, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installGeneratorMock, url } from './generator-mocks';
import type { TenantCardList, TenantsSettings, TenantsStructure, TenantsSummary } from '../src/api/tenants';
import { expectNoSidewaysScroll } from './helpers/no-sideways-scroll';
import { named, nameOf } from './helpers/unit-types';

// TENANTS-CORE-2690: the category shell of Tenant Relations on the REAL build against mocked routes (fake buildings and names only) -
// module off: the rail is as before (the notice board entry, no category); module on: the category stands in the board's place, opens
// on the residents' tab (the interim building picture with masked cards) and holds the board as its last tab; the commercial wording;
// the settings page (the switch, a building's override, one save with the revision). Nothing scrolls sideways on desktop, tablet and phone.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-tenants-shell-2690.spec.ts --workers=2
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../test-results/tenants-core-2690');
// UNIT-TYPES-2780: every unit of an answer carries its type and its name, as the server sends them
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(named(body)) });
const NOW = '2026-12-15T08:00:00Z';
const PERMS = ['tenants.view', 'tenants.manage', 'tenants.configure', 'system.configure', 'notices.view'];
type Kind = 'residential' | 'commercial';

const unit = (id: string, floor: string, label: string, cards: number, vacant = false) => ({
  id, floor_id: floor, label, kind: vacant ? 'vacant' : 'apartment', entrance: '', sort_order: 0, cards, state: vacant ? 'vacant' : cards ? 'occupied' : 'empty', revision: 1,
  type: 'apartment', unit_name: nameOf('apartment', label),
}) as const;
const STRUCTURE: TenantsStructure = {
  building_id: 'b1', revision: 'r1',
  floors: [
    { id: 'f0', name: 'קרקע', level: 0, units: [unit('u1', 'f0', '1', 2), unit('u2', 'f0', '2', 0)] },
    { id: 'f1', name: 'קומה 1', level: 1, units: [unit('u3', 'f1', '3', 1), unit('u4', 'f1', '4', 0, true), unit('u5', 'f1', '5', 1)] },
    { id: 'f2', name: 'קומה 2', level: 2, units: [unit('u6', 'f2', '6', 1), unit('u7', 'f2', '7', 0)] },
  ],
};
// UNIT-TYPES-2780: the units of a commercial building are of the type "unit" (migration 0264)
const commercial = (s: TenantsStructure): TenantsStructure => ({
  ...s, floors: s.floors.map((f) => ({ ...f, units: f.units.map((u) => ({ ...u, type: 'unit', unit_name: nameOf('unit', u.label) })) })),
});
const summary = (kind: Kind): TenantsSummary => ({
  kind,
  buildings: [{ id: 'b1', name: 'בניין הדקל', site_id: 's1', site_name: 'אתר לדוגמה', kind, floors: 3, units: 7, cards: 5, committee: false, can_manage: true, sees_phones: false }],
  can: { view: true, manage: true, structure: false, phones: false, file: false, file_export: false, reveal: false, messages_send: false, messages_urgent: false, receipts: false,
    inbox: false, inbox_committee: false, payments_view: false, payments_manage: false, committee: false, configure: true,
    committee_manage: false, committee_expose: false, committee_approve: false }, // TENANTS-COMMITTEE-SCREEN-2740
});
const CARDS: TenantCardList = {
  unit: unit('u1', 'f0', '1', 2),
  cards: [
    { id: 'c1', unit_id: 'u1', name: 'נועה לדוגמה', role: 'owner', phone_masked: '050-•••-••12', wa_consent: 'yes', app: { state: 'paired', link_sent_at: null, devices: 1 },
      lives_from: null, lives_until: null, lang: 'he', revision: 1 },
    { id: 'c2', unit_id: 'u1', name: 'אורי לדוגמה', role: 'tenant', phone_masked: null, wa_consent: 'unknown', app: { state: 'none', link_sent_at: null, devices: 0 },
      lives_from: null, lives_until: null, lang: 'he', revision: 1 },
  ],
};
const settings = (enabled: boolean, kind: Kind, revision = 3): TenantsSettings => ({
  revision,
  switches: { enabled, gate_enabled: false, gate_prefix: 'home', gate_browser: true },
  values: { 'site.kind': kind, 'structure.merge_duplicates': true, 'pairing.phones_per_unit': 4, 'pairing.devices_per_phone': 2, 'pairing.approval': false, 'committee.phones': true },
  buildings: {},
  schema: [
    { key: 'site.kind', default: 'residential', type: 'choice', who: 'sys', per_building: true, choices: ['residential', 'commercial', 'mixed'] },
    { key: 'structure.merge_duplicates', default: true, type: 'bool', who: 'mgmt', per_building: false },
    { key: 'pairing.phones_per_unit', default: 4, type: 'int', who: 'mgmt', per_building: true, min: 1, max: 20, zero_ok: false },
    { key: 'pairing.devices_per_phone', default: 2, type: 'int', who: 'mgmt', per_building: true, min: 1, max: 10, zero_ok: false },
    { key: 'pairing.approval', default: false, type: 'bool', who: 'mgmt', per_building: false },
    { key: 'committee.phones', default: true, type: 'bool', who: 'mgmt', per_building: true },
  ],
  can: { mgmt: true, sys: true, mgmt_buildings: ['b1'] },
  places: [{ id: 'b1', name: 'בניין הדקל', site_name: 'אתר לדוגמה' }],
});

// TENANTS-RESIDENTS-2690: the residents picture of b1 (GET /tenants/buildings/b1/residents)
const RESIDENTS = {
  building_id: 'b1', limits: { phones_per_unit: 4, devices_per_phone: 2 }, sees_phones: false, can_manage: true, committee: false,
  counts: { units: 7, cards: 5, app: 1, wa: 2, none: 2, link_sent: 0, former: 0 }, floors: STRUCTURE.floors.map((f) => ({ id: f.id, cards: f.units.reduce((n, u) => n + u.cards, 0) })),
  units: STRUCTURE.floors.flatMap((f) => f.units).map((u) => ({ id: u.id, reach: u.cards ? (u.id === 'u1' ? 'app' : 'wa') : 'empty', cards: u.cards, phones: u.cards, former: 0 })),
};

type Call = { method: string; path: string; body: unknown };

async function install(page: Page, o: { on: boolean; kind?: Kind; perms?: string[] }): Promise<Call[]> {
  const kind = o.kind ?? 'residential';
  const calls: Call[] = [];
  await page.clock.setFixedTime(new Date(NOW));
  await installGeneratorMock(page, { perms: o.perms ?? PERMS, count: 0,
    modules: { tickets: false, notices: true, tenants: o.on, tenants_kind: kind } as unknown as { tickets: boolean } });
  await page.route('**/api/v1/notices**', (route) => {
    const p = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    if (p === 'notices') return json(route, { notices: [], can: { view: true, manage: false, manage_all: false, push: false, boards: false, configure: false }, now: NOW,
      defaults: { default_days: 7, default_severity: 'info', push_default: 'by_severity' } });
    if (p === 'notices/boards') return json(route, { boards: [], full: false });
    return json(route, { code: 'not_found', user_message: 'x', retryable: false, correlation_id: 'm', details: {} }, 404);
  });
  let doc = settings(o.on, kind);
  await page.route('**/api/v1/tenants/**', async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname.replace(/^.*\/api\/v1\//, '');
    const method = req.method();
    const body: unknown = method === 'GET' ? null : (() => { try { return req.postDataJSON(); } catch { return null; } })();
    calls.push({ method, path: p, body });
    if (p === 'tenants/settings' && method === 'GET') return json(route, doc);
    if (p === 'tenants/settings' && method === 'PUT') {
      const b = body as { revision: number; values?: Record<string, unknown>; buildings?: Record<string, Record<string, unknown>>; switches?: Partial<TenantsSettings['switches']> };
      doc = { ...doc, revision: doc.revision + 1, values: { ...doc.values, ...(b.values ?? {}) }, buildings: { ...doc.buildings, ...(b.buildings ?? {}) },
        switches: { ...doc.switches, ...(b.switches ?? {}) } };
      return json(route, doc);
    }
    if (!o.on) return json(route, { code: 'not_found', user_message: 'x', retryable: false, correlation_id: 'm', details: {} }, 404);
    if (p === 'tenants/summary') return json(route, summary(kind));
    if (p === 'tenants/buildings/b1/structure') return json(route, kind === 'commercial' ? commercial(STRUCTURE) : STRUCTURE);
    if (p === 'tenants/units/u1/cards') return json(route, CARDS);
    // TENANTS-RESIDENTS-2690: the residents' screen reads the residents picture and the chosen card
    if (p === 'tenants/buildings/b1/residents') return json(route, RESIDENTS);
    if (p === 'tenants/cards/c1') return json(route, { card: { ...CARDS.cards[0], building_id: 'b1', floor_id: 'f0', phone_confirmed: false, wa_consent_via: null,
      marketing_consent: 'unknown', link_sent_count: 0, created_at: NOW, updated_at: NOW } });
    return json(route, { code: 'not_found', user_message: 'x', retryable: false, correlation_id: 'm', details: {} }, 404);
  });
  return calls;
}

async function noSidewaysScroll(page: Page) {
  await expectNoSidewaysScroll(page);
}

/** The rail on desktop and tablet; the phone's bar (or its area picker) carries the same entries. */
const entry = (page: Page, id: string) => page.locator(`sw-app [data-nav="${id}"]`).first();

test.describe('Tenant Relations category shell', () => {
  test.beforeAll(() => fs.mkdirSync(OUT, { recursive: true }));

  test('module off: the notice board keeps its own entry and the category is absent', async ({ page }) => {
    const calls = await install(page, { on: false });
    await page.goto(url('/devices/notices'));
    await expect(page.locator('sw-app devices-notices')).toBeVisible();
    await expect(page.locator('sw-app [data-nav="tenants"]')).toHaveCount(0);
    await expect(page.locator('sw-app [data-nav="notices"]')).not.toHaveCount(0);
    expect(calls.filter((c) => c.path !== 'tenants/settings')).toEqual([]); // nothing of the module is asked for
  });

  test('module on: the category stands in the board place, opens on the building picture and holds the board tab', async ({ page }) => {
    await install(page, { on: true });
    await page.goto(url('/devices/notices'));
    await expect(page.locator('sw-app [data-nav="notices"]')).toHaveCount(0);
    const nav = entry(page, 'tenants');
    await expect(nav).toHaveAttribute('aria-label', 'קשרי דיירים');
    await expect(nav).toHaveAttribute('aria-current', 'page'); // the board is a tab of the category
    await expect(nav).toHaveAttribute('href', '#/tenants/residents');
    await page.goto(url('/tenants'));
    await expect(page).toHaveURL(/#\/tenants\/residents$/);
    // TENANTS-RESIDENTS-2690: the residents' screen stands in the interim picture's place (tests/evidence-tenants-residents-2690.spec.ts has the rest)
    const screen = page.locator('sw-app tenants-index tenants-residents');
    const picture = screen.locator('tenants-residents-picture');
    await expect(picture.locator('button.u')).toHaveCount(7);
    await expect(picture.locator('button.u[data-kind="vacant"]')).toHaveCount(1);
    await picture.locator('button.u[data-unit="u1"]').click();
    await expect(screen.locator('[data-person]')).toHaveCount(2);
    await expect(screen.locator('tenants-resident-card [data-phone-hidden]')).toBeVisible(); // sees_phones false: no number at all
    await expect(picture.locator('button.u[data-unit="u1"]')).toHaveAttribute('aria-current', 'true');
    await noSidewaysScroll(page);
    await page.screenshot({ path: path.join(OUT, `residents-${test.info().project.name}.png`) });
    if (test.info().project.name === 'mobile') await page.goto(url('/devices/notices')); // the phone's row may be a list chip
    else {
      const tabs = page.locator('sw-app sw-tabs[data-area-tabs]').first();
      await expect(tabs.locator('[role="tab"]')).toHaveText(['דיירים', 'פרטיות', 'לוח הודעות']); // TENANTS-PRIVACY-2690: tenants.manage opens the privacy tab
      await tabs.locator('[role="tab"]', { hasText: 'לוח הודעות' }).click();
    }
    await expect(page).toHaveURL(/#\/tenants\/board$/); // TENANTS-BOARD-2690: the board tab's address (the old one redirects to it)
    await expect(page.locator('sw-app devices-notices')).toBeVisible();
    await expect(entry(page, 'tenants')).toHaveAttribute('aria-current', 'page');
  });

  test('a commercial site reads its own words', async ({ page }) => {
    await install(page, { on: true, kind: 'commercial' });
    await page.goto(url('/tenants/residents'));
    await expect(entry(page, 'tenants')).toHaveAttribute('aria-label', 'פרסום');
    await expect(page.locator('sw-app tenants-residents [data-tenants-unit] h2 .t')).toHaveText('יחידה 6'); // TENANTS-RESIDENTS-2690: the unit word
    if (test.info().project.name !== 'mobile') await expect(page.locator('sw-app sw-tabs[data-area-tabs]').first().locator('[role="tab"]')).toHaveText(['עסקים', 'פרטיות', 'לוח הודעות']);
  });

  test('a notice-board-only user sees the board alone under the category', async ({ page }) => {
    await install(page, { on: true, perms: ['notices.view'] });
    await page.goto(url('/tenants/residents'));
    await expect(page).toHaveURL(/#\/tenants\/board$/); // the residents tab is not his: the first tab he is offered (TENANTS-BOARD-2690: its address)
    await expect(entry(page, 'tenants')).toHaveAttribute('href', '#/tenants/board');
  });

  test('settings: the switch and a building override, one save with the revision; the rail follows at once', async ({ page }) => {
    const calls = await install(page, { on: false });
    await page.goto(url('/system/tenants'));
    const root = page.locator('sw-app system-tenants');
    await expect(root.locator('[data-row="switch.enabled"]')).toBeVisible();
    await expect(root.locator('[data-row="site.kind"]')).toBeVisible();
    await noSidewaysScroll(page);
    await page.screenshot({ path: path.join(OUT, `settings-${test.info().project.name}.png`) });
    await root.locator('select[data-scope]').selectOption('b1');
    await root.locator('select[data-group]').selectOption('pairing');
    const phones = root.locator('input[data-setting="pairing.phones_per_unit"]');
    await expect(phones).toHaveValue('4');
    await expect(root.locator('[data-row="pairing.approval"]')).toHaveCount(0); // not a building setting
    await phones.fill('25');
    await expect(phones).toHaveAttribute('aria-invalid', 'true');
    await expect(root.locator('sw-button[data-settings-save]')).toHaveAttribute('disabled', '');
    await phones.fill('6');
    await root.locator('sw-button[data-settings-save]').click();
    await expect.poll(() => calls.filter((c) => c.method === 'PUT').length).toBe(1);
    expect(calls.find((c) => c.method === 'PUT')!.body).toEqual({ revision: 3, buildings: { b1: { 'pairing.phones_per_unit': 6 } } });
    await expect(root.locator('[data-row="pairing.phones_per_unit"]')).toContainText('שונה לבניין הזה');
    await expect(root.locator('[data-reset="pairing.phones_per_unit"]')).toBeVisible();
    // the switch: the whole installation's general group; the rail shows the category at once
    await root.locator('select[data-scope]').selectOption('');
    await root.locator('select[data-group]').selectOption('general');
    await expect(page.locator('sw-app [data-nav="tenants"]')).toHaveCount(0);
    await root.locator('sw-toggle[data-switch="enabled"]').click();
    await root.locator('sw-button[data-settings-save]').click();
    await expect.poll(() => calls.filter((c) => c.method === 'PUT').length).toBe(2);
    expect(calls.filter((c) => c.method === 'PUT')[1].body).toEqual({ revision: 4, switches: { enabled: true } });
    await expect(page.locator('sw-app [data-nav="tenants"]')).not.toHaveCount(0);
    await expect(page.locator('sw-app [data-nav="notices"]')).toHaveCount(0);
  });
});
