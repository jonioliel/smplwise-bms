import { expect, type Page, type Route } from '@playwright/test';
import { BUILDING, CUSTOMERS, FLOORS } from '../src/customer-card/fixtures';
import type { Customer } from '../src/customer-card/model';
import { LEFT, LEFT_ON, cardWire, heldWire, partsWire, previewWire, rowsWire, suggestionsWire } from './customer-card-wire';
import { ADMIN } from './page-access-fixtures';
import { nameOf } from './helpers/unit-types';
import { installPageAccessMock, type Person } from './page-access-mock';

// CUSTOMER-CARD-2780: the electricity's customers of the real app on the invented customers, with the customer card's switch on.
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const PERSON = { id: 'uri', name: 'אורי', permissions: [...new Set([...ADMIN, 'energy.view', 'energy.bills', 'energy.manage', 'tenants.view', 'tenants.manage', 'tenants.configure', 'system.configure'])] };

const billing = (c: Customer) => ({
  id: `e-${c.id}`, customer_number: c.number, name: c.name, revision: 1, account_count: c.accounts.power, address: '', phone: c.phone, email: c.email, tax_id: c.taxId, notes: '', can_edit: true,
});
/** A day of the meter: the invented month's figure over its days, so the chart tells the card's own story. A day belongs to the month of the site's
 *  zone (two or three hours before UTC), and a month that the list has twice, a year apart, is the last one: the one the card names. */
const series = (c: Customer, step: string, from: string, to: string) => {
  const items: { start: string; kwh: number }[] = [];
  const hour = 3_600_000;
  for (let t = Date.parse(from); t < Date.parse(to); t += step === '1d' ? 24 * hour : hour) {
    const local = new Date(t + 3 * hour);
    const month = local.toISOString().slice(5, 7);
    const days = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + 1, 0)).getUTCDate();
    const who = c.id === 'c2' && t < Date.parse(`${LEFT_ON}T22:00:00Z`) ? LEFT : c; // the meter counted for whoever was there before
    const value = [...who.power].reverse().find((m) => m.month.endsWith(`-${month}`))?.value;
    if (value) items.push({ start: new Date(t).toISOString(), kwh: Math.round((value / days / (step === '1d' ? 1 : 24)) * 100) / 100 });
  }
  return { items };
};

export interface BillsMock {
  /** What was written, in order: the method, the path and the body. */
  writes: { line: string; body: Record<string, unknown> }[];
  /** The periods that were asked of a meter. */
  reads: { from: string; to: string }[];
  /** The details of a customer change, as if they were saved elsewhere: everything that names him answers with them from now on. */
  change: (id: string, to: Partial<ReturnType<typeof billing>>) => void;
}

export async function bills(page: Page, lang: 'he' | 'en' = 'he', customers = true, person: Person = PERSON): Promise<BillsMock> {
  const numbered = CUSTOMERS.filter((c) => c.number);
  const modules = { tenants: true, tenants_kind: 'mixed', customers };
  const kept = new Map(numbered.map((c) => [`e-${c.id}`, { ...billing(c), accounts: [{ id: `${c.id}-a`, name: c.holdings[0]?.what ?? c.name, status: 'active' }], bills: [] }]));
  const extra: Record<string, unknown> = {
    'energy/customers/next-number': { customer_number: '1090' },
    ...Object.fromEntries([...kept].map(([id, c]) => [`energy/customers/${id}`, c])),
    'customers/overview': rowsWire(), 'customers/suggestions': suggestionsWire(),
    ...Object.fromEntries([...CUSTOMERS, LEFT].flatMap((c) => [[`customers/${c.id}`, cardWire(c)], [`customers/${c.id}/parts`, partsWire(c)]])),
    'tenants/summary': { kind: 'mixed', buildings: [{ id: 'b1', name: BUILDING, site_id: 's1', site_name: BUILDING, kind: 'mixed', floors: FLOORS.length, units: 0, cards: 0, committee: false, can_manage: true, sees_phones: true }], can: { view: true, manage: true } },
    'tenants/buildings/b1/structure': { building_id: 'b1', revision: 'r1', floors: FLOORS.map((f) => ({ ...f, units: f.units.map(({ typeKey, ...u }) => ({ ...u, type: typeKey, unit_name: nameOf(typeKey, u.label) })) })) },
    'tenants/settings': { revision: 1, switches: { enabled: true, gate_enabled: false, gate_prefix: 'home', gate_browser: false }, values: { 'site.kind': 'mixed' }, buildings: {},
      schema: [{ key: 'site.kind', default: 'mixed', type: 'choice', who: 'sys', per_building: true, choices: ['residential', 'commercial', 'mixed'] }], can: { mgmt: true, sys: true, mgmt_buildings: ['b1'] }, places: [{ id: 'b1', name: BUILDING, site_name: BUILDING }] },
  };
  const out: BillsMock = { writes: [], reads: [], change: (id, to) => {
    const c = kept.get(id);
    if (!c) return;
    Object.assign(c, to, { revision: c.revision + 1 });
    Object.assign(extra[`customers/${id.slice(2)}`] as object, { name: c.name, phone: c.phone, email: c.email });
    const row = (extra['customers/overview'] as ReturnType<typeof rowsWire>).items.find((r) => r.energy_customer_id === id);
    if (row) row.name = c.name;
  } };
  await installPageAccessMock(page, { person, lang, modules, extra });
  const write = (route: Route) => {
    const req = route.request();
    const body = (req.postDataJSON() ?? {}) as Record<string, unknown>;
    out.writes.push({ line: `${req.method()} ${new URL(req.url()).pathname.replace(/^.*\/api\/v1\//, '')}`, body });
    return body;
  };
  await page.route(/\/api\/v1\/energy\/customers(\?|$)/, (route) => {
    if (route.request().method() === 'GET') return json(route, { items: [...kept.values()] });
    write(route);
    return json(route, { ...billing(numbered[0] as Customer), customer: { id: numbered[0]?.id } });
  });
  await page.route(/\/api\/v1\/energy\/customers\/e-[^/?]+(\?|$)/, (route) => {
    const method = route.request().method();
    if (method === 'GET') return route.fallback();
    const { base_revision, ...body } = write(route);
    expect(method === 'DELETE' || Number(base_revision) > 0, 'a change names the revision it was made on').toBe(true);
    const id = new URL(route.request().url()).pathname.split('/').pop() ?? '';
    if (method === 'PATCH') {
      out.change(id, body);
      return json(route, kept.get(id));
    }
    kept.delete(id);
    delete extra[`energy/customers/${id}`];
    const all = extra['customers/overview'] as ReturnType<typeof rowsWire>;
    all.items = all.items.filter((r) => r.energy_customer_id !== id);
    return route.fulfill({ status: 204, body: '' });
  });
  await page.route('**/api/v1/energy/meters/*/series*', (route) => {
    const url = new URL(route.request().url());
    const c = CUSTOMERS.find((x) => url.pathname.includes(`/m-${x.id}-`));
    out.reads.push({ from: url.searchParams.get('from') ?? '', to: url.searchParams.get('to') ?? '' });
    return json(route, c ? series(c, url.searchParams.get('step') ?? '1d', url.searchParams.get('from') ?? '', url.searchParams.get('to') ?? '') : { items: [] });
  });
  await page.route('**/api/v1/customers/preview', (route) => {
    const body = route.request().postDataJSON() as { customer: { place?: { unit_ids?: string[]; floor_id?: string }; accounts?: unknown[] } };
    const { unit_ids: [unit] = [], floor_id: floor } = body.customer.place ?? {};
    if (floor) return json(route, { makes: ['customer'], more: false, can_contact: true, same: [], customers: heldWire(floor), people: [], accounts: [] });
    return json(route, unit ? previewWire(unit, body.customer) : { makes: ['customer'], more: false, can_contact: false, same: [], customers: [], people: [], accounts: [] });
  });
  await page.route('**/api/v1/customers/suggestions', (route) => {
    if (route.request().method() === 'GET') return route.fallback();
    write(route);
    return json(route, { linked: 1, refused: 0 });
  });
  await page.route('**/api/v1/settings', (route) => {
    if (route.request().method() !== 'PATCH') return route.fallback();
    const body = write(route) as Record<string, string>;
    modules.customers = body['customers.enabled'] === 'true';
    return json(route, { settings: body, can_edit: true });
  });
  return out;
}
