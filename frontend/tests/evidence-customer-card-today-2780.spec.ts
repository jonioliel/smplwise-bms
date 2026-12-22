import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Locator, type Page, type Route } from '@playwright/test';
import { customersOf, FLOORS, BUILDING, peopleOf, reachOf } from '../src/customer-card/fixtures';
import type { Customer } from '../src/customer-card/model';
import { unitWire } from './customer-card-wire';
import { installGeneratorMock } from './generator-mocks';
import { gotoApp } from './helpers/app-ready';
import { ADMIN } from './page-access-fixtures';
import { at, installPageAccessMock } from './page-access-mock';

// CUSTOMER-CARD-2780: the before / after pairs of the REAL screens of the product, fed with one list of invented customers: "today" with the
// customer card's switch off, "after" with it on. Off unless asked for:
//   SW_EVIDENCE=1 npx playwright test tests/evidence-customer-card-today-2780.spec.ts --workers=1
const OUT = process.env.SW_SHOTS || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs', 'design', 'evidence', 'CUSTOMER-CARD-2780');
test.skip(process.env.SW_EVIDENCE !== '1', 'pictures only on request');

const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const shot = async (page: Page, name: string, project: string) => {
  mkdirSync(OUT, { recursive: true });
  await page.waitForTimeout(500);
  await expect(page.locator('[data-perf-probe]'), 'the drawing speed is measured once after the page opens').toHaveCount(0);
  await page.screenshot({ path: path.join(OUT, `${name}-${project}.png`) });
};

const accountsOf = (c: Customer) => Array.from({ length: c.accounts.power + c.accounts.water }, (_, i) => ({ id: `${c.id}-a${i}`, name: i < c.accounts.power ? `חשמל, ${c.holdings[i]?.what ?? c.name}` : `מים, ${c.holdings[0]?.what ?? c.name}`, status: 'active' }));
const wire = (c: Customer) => ({
  id: c.id, customer_number: c.number, name: c.name, revision: 1, account_count: c.accounts.power + c.accounts.water, address: '', phone: c.phone, email: c.email, tax_id: c.taxId, notes: '',
});

test('today: the customers of the electricity and the card of one', async ({ page }, info) => {
  const all = customersOf('demo');
  await installPageAccessMock(page, { person: { id: 'uri', name: 'אורי', permissions: [...new Set([...ADMIN, 'energy.view', 'energy.bills', 'energy.manage'])] }, extra: {
    'energy/customers': { items: all.map(wire) },
    ...Object.fromEntries(all.map((c) => [`energy/customers/${c.id}`, { ...wire(c), accounts: accountsOf(c), bills: [] }])),
  } });
  await gotoApp(page, at('/infra/electricity/customers'));
  await expect(page.locator('[data-customer-row]').first()).toBeVisible();
  await shot(page, '00a-today-customers', info.project.name);
  await page.locator('[data-customer-row] a').first().click();
  await expect(page.locator('[data-customer-card]')).toBeVisible();
  await shot(page, '00b-today-customer-card', info.project.name);
});

/** The people whose home the unit is, as the residents screen gets them. */
const cardsOf = (unit: string) => peopleOf(unit, 'demo').map((c, i) => ({
  id: `${unit}-${i}`, unit_id: unit, name: c.name, role: c.role === 'owner' ? 'owner' : 'tenant', phone_masked: c.phone ? `••••••${c.phone.slice(-2)}` : null, wa_consent: 'yes', lives_from: null, lives_until: null, lang: 'he', revision: 1,
  app: { state: c.app ? 'paired' : 'none', link_sent_at: null, devices: c.app ? 1 : 0 },
}));

/** Everything the residents screen has today, by what each part is for. */
const TODAY_PARTS = ['[data-search]', '[data-open-filters]', 'tenants-invite-key', '[data-new-card]', '.kpis', 'tenants-residents-picture', '[data-add-to-unit]', '[data-unit-phones]', '[data-person]'];
const CARD_PARTS = ['[data-edit]', '[data-move]', '[data-add-unit]', '[data-remove]', '[data-consent]'];

async function residents(page: Page, customers: boolean) {
  await installGeneratorMock(page, { perms: ['tenants.view', 'tenants.manage', 'tenants.reveal', 'notices.view'], count: 0, modules: { tickets: false, notices: true, tenants: true, tenants_kind: 'mixed', customers } as unknown as { tickets: boolean } });
  await page.route('**/api/v1/customers/units/**', (route) => json(route, unitWire(new URL(route.request().url()).pathname.split('/').pop() ?? '')));
  const units = FLOORS.flatMap((f) => f.units);
  const cards = units.reduce((n, u) => n + u.cards, 0);
  const by = (r: string) => [...reachOf('demo').values()].filter((u) => u.reach === r).reduce((n, u) => n + u.cards, 0);
  await page.route('**/api/v1/tenants/**', async (route) => {
    const p = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    if (p === 'tenants/summary') {
      return json(route, { kind: 'mixed', buildings: [{ id: 'b1', name: BUILDING, site_id: 's1', site_name: BUILDING, kind: 'mixed', floors: FLOORS.length, units: units.length, cards, committee: false, can_manage: true, sees_phones: true }],
        can: { view: true, manage: true, structure: true, phones: true, file: false, file_export: false, reveal: true, messages_send: false, messages_urgent: false, receipts: false, inbox: false, inbox_committee: false, payments_view: false, payments_manage: false, committee: false, configure: false } });
    }
    if (p === 'tenants/buildings/b1/structure') return json(route, { building_id: 'b1', revision: 'r1', floors: FLOORS });
    if (p === 'tenants/buildings/b1/residents') {
      return json(route, { building_id: 'b1', limits: { phones_per_unit: 4, devices_per_phone: 2 }, sees_phones: true, can_manage: true, committee: false, counts: { units: units.length, cards, app: by('app'), wa: by('wa'), none: by('none'), link_sent: 2, former: 1 }, units: [...reachOf('demo').values()] });
    }
    const of = /^tenants\/units\/([^/]+)\/cards$/.exec(p);
    if (of) {
      const id = of[1] ?? '';
      return json(route, { unit: units.find((u) => u.id === id), cards: cardsOf(id) });
    }
    const paired = /^tenants\/cards\/([^/]+)-(\d+)\/devices$/.exec(p);
    if (paired) {
      const on = cardsOf(paired[1] ?? '')[Number(paired[2])]?.app.devices ?? 0;
      return json(route, { card_id: '', pairing: {}, devices: Array.from({ length: on }, (_, i) => ({ id: `d${i}`, kind: 'android', label: 'Galaxy S24', state: 'active', paired_at: '2026-03-02T09:00:00Z', last_seen_at: '2026-12-22T07:00:00Z', app_version: '1.6' })) });
    }
    const one = /^tenants\/cards\/([^/]+)-(\d+)$/.exec(p);
    const card = one ? cardsOf(one[1] ?? '')[Number(one[2])] : undefined;
    if (card) {
      return json(route, { card: { ...card, building_id: 'b1', floor_id: units.find((u) => u.id === card.unit_id)?.floor_id ?? '', phone_confirmed: true, wa_consent_via: 'management', marketing_consent: 'unknown',
        link_sent_count: 0, note: '', created_at: '2026-03-01T08:00:00Z', updated_at: '2026-03-01T08:00:00Z' } });
    }
    return json(route, { code: 'not_found', user_message: 'לא נמצא', details: {} }, 404);
  });
}

async function openUnit(page: Page, project: string, unit: string) {
  await gotoApp(page, at('/tenants/residents'));
  const screen = page.locator('sw-app tenants-residents');
  if (project === 'mobile') await screen.locator('sw-segmented.steps').getByText('הבניין').click();
  await screen.locator(`tenants-residents-picture button.u[data-unit="${unit}"]`).click();
  if (project === 'mobile') await screen.locator('sw-segmented.steps').getByText('הדירה').click();
  await expect(screen.locator(`[data-tenants-unit="${unit}"] tenants-resident-card .rcard`)).toBeVisible();
  await expect(screen.getByText('טוען')).toHaveCount(0);
  return screen;
}
/** The figures of the screen: the counters, the tree and the picture. */
const figures = (screen: Locator) => screen.evaluate((el) => {
  const text = (sel: string) => [...(el.shadowRoot?.querySelectorAll(sel) ?? [])].map((x) => (x.shadowRoot ?? x).textContent?.replace(/\s+/g, ' ').trim() ?? '');
  return { kpis: text('.kpi'), tree: text('[data-tenants-tree] sw-place-tree'), picture: text('tenants-residents-picture') };
});
/** What the resident's card shows, and whether its last row is inside it. */
const cardOf = (screen: Locator) => screen.locator('tenants-resident-card .rcard').evaluate((el) => {
  const last = [...el.children].filter((x) => (x as HTMLElement).offsetHeight).pop();
  return { text: el.textContent?.replace(/\s+/g, ' ').trim() ?? '', cut: !!last && last.getBoundingClientRect().bottom > el.getBoundingClientRect().bottom + 1 };
});

test('the residents of a unit: today, and with the customer of the unit over them', async ({ page }, info) => {
  await residents(page, false);
  const now = await openUnit(page, info.project.name, 'u412');
  await expect(now.locator('customer-unit-strip')).toHaveCount(0);
  const before = { figures: await figures(now), card: await cardOf(now) };
  await shot(page, '00c-today-residents', info.project.name);

  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await residents(page, true);
  await page.reload();
  const after = await openUnit(page, info.project.name, 'u412');
  const strip = after.locator('customer-unit-strip');
  await expect(strip.locator('[data-customer]')).toBeVisible();
  await page.waitForTimeout(400);
  expect(await figures(after), 'the same source, so the same numbers').toEqual(before.figures);
  expect((await cardOf(after)).text, 'the resident is shown whole, as today').toBe(before.card.text);
  if (!before.card.cut) expect((await cardOf(after)).cut, 'no row of the resident is lost').toBe(false);
  for (const sel of TODAY_PARTS) expect(await after.locator(sel).count(), `${sel} is still there`).toBeGreaterThan(0);
  for (const sel of CARD_PARTS) await expect(after.locator('tenants-resident-card').locator(sel), `${sel} is still there`).toHaveCount(1);
  await shot(page, '03-residents-with-customer', info.project.name);

  await openUnit(page, info.project.name, 'u501');
  await expect(strip.locator('[data-customer]')).toBeVisible();
  await shot(page, '04-residents-business', info.project.name);
});
