import type { Page, Route } from '@playwright/test';
import { mockBackend } from '../../src/api/electricity-billing-mock';
import { installElectricityMock } from '../electricity-mocks';

/**
 * ELEC-ONE-PLACE-2780: the customers page while the customer card is switched on (`customers.enabled`, CUSTOMER-CARD-2780). The customers are the
 * ones of the demo building, answered as the server answers them; `own` names the customer behind each of them (nobody: not matched yet).
 * Nothing here is imported from the card itself, so the file compiles before the card is there. Every name is invented.
 */
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const refuse = (route: Route, status: number, code: string, user_message: string) => json(route, { code, user_message, retryable: false, correlation_id: 'mock', details: {} }, status);

type Body = Parameters<typeof mockBackend.createCustomer>[0];
type Billing = Awaited<ReturnType<typeof mockBackend.getCustomer>>;

const place = (floor: number, label: string, kind: string) => ({ unit_id: `u${label}`, floor_id: `f${floor}`, label, kind, floor_name: `קומה ${floor}`, building_name: 'בניין הדוגמה' });
const PLACES: Record<string, ReturnType<typeof place>> = { c1: place(1, '101', 'office'), c2: place(2, '204', 'office'), c3: place(0, '3', 'shop'), c4: place(0, '1', 'office') };
const placeOf = (id: string) => PLACES[id] ?? place(3, '301', 'office');
const holding = (id: string) => ({ id: `h-${id}`, ...placeOf(id), building_id: 'b1', starts_on: '2026-01-01', ends_on: null, running: true, together: false });
/** The meters behind the accounts of each customer, by the names of the demo building. */
const METERS: Record<string, [string, string][]> = { c1: [['m2', 'לוח סטודיו']], c2: [['m5', 'לוח גל-טק']], c4: [['m1', 'לוח ראשי - בניין']] };
const BLANK: Body = { name: '', customer_number: '', address: '', phone: '', email: '', tax_id: '', notes: '' };

/** His bills as the bills screen has them: issued and sent ones wait for payment. */
async function billsOf(id: string) {
  const all = (await mockBackend.listBills({ customer_id: id }).catch(() => ({ items: [] }))).items.filter((b) => b.state === 'issued' || b.state === 'sent' || b.state === 'paid');
  const items = all.map((b) => ({ id: b.id, utility: 'power', account_id: b.account_id, number: b.number ?? '', starts_on: b.period.from, ends_on: b.period.to, due_date: null, total: String(b.total ?? '0.00'), state: b.state === 'paid' ? 'paid' : 'open', kwh: b.kwh }));
  const open = items.filter((b) => b.state === 'open');
  return { items, last: items[0], owed: { to_pay: open.reduce((n, b) => n + Number(b.total), 0).toFixed(2), open: open.length, late: 0 } };
}

export async function installCustomersOn(page: Page, perms: string[], own: Record<string, string>): Promise<void> {
  await installElectricityMock(page, { perms });
  await page.route('**/api/v1/me', (route) => json(route, {
    user: { id: 'u-elec', username: 'elec', display_name: 'דנה', source: 'ingress' }, channel: 'local', remote: null, bindings: [],
    permissions_installation: perms, permissions_any: perms, has_access: true, permission_revision: 1, bootstrap_state: 'done', modules: { customers: true },
  }));
  const manage = perms.includes('energy.manage'); // as services/customers.py: whoever keeps the bills' side changes all of him, and whoever only reads it nothing
  const may = { details: manage ? ['address', 'email', 'kind', 'name', 'phone', 'tax_id'] : [], water_details: false, gives_bills: perms.includes('energy.bills'), entry_day: manage, separate: false, turns: [] };
  const card = (id: string, c: Billing) => ({
    id, kind: 'company', name: c.name, revision: c.revision, billing: { id: c.id, customer_number: c.customer_number, closed: false }, phone: c.phone, email: c.email, tax_id: c.tax_id, address: c.address,
    holdings: [holding(c.id)], contacts: [], elsewhere: false, may, ...(manage ? {} : { partial: true }),
  });
  await page.route(/\/api\/v1\/customers(\/|$)/, async (route) => {
    const [id = '', part = ''] = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\/customers\/?/, '').split('/');
    if (id === 'overview') {
      const items = await Promise.all((await mockBackend.listCustomers()).map(async (c) => ({ id: own[c.id] ?? null, energy_customer_id: c.id, kind: own[c.id] ? 'company' : null, name: c.name, places: own[c.id] ? [placeOf(c.id)] : [], bills: (await billsOf(c.id)).owed })));
      return json(route, { items });
    }
    if (id === 'preview') return json(route, { makes: ['customer'], more: false, can_contact: true, same: [], customers: [], people: [], accounts: [] });
    const billing = Object.keys(own).find((k) => own[k] === id);
    const c = billing ? await mockBackend.getCustomer(billing).catch(() => null) : null;
    if (!c) return refuse(route, 404, 'not_found', 'הלקוח לא נמצא');
    if (part === 'turnovers') return json(route, { items: [] });
    if (part === 'parts') {
      const { items, last, owed } = await billsOf(c.id);
      return json(route, { can: { details: manage, places: manage }, people: [], bills: { ...owed, items }, use: { power: last ? { ends_on: last.ends_on, amount: String(last.kwh) } : null, water: null },
        meters: (METERS[c.id] ?? []).map(([m, name]) => ({ id: m, utility: 'power', name })), dues: null, inquiries: null });
    }
    return json(route, card(id, c));
  });
  await page.route(/\/api\/v1\/energy\/customers(\/|\?|$)/, async (route) => {
    const req = route.request();
    const id = new URL(req.url()).pathname.replace(/^.*\/energy\/customers\/?/, '');
    try {
      if (id === 'next-number') return await json(route, { customer_number: await mockBackend.nextCustomerNumber() });
      if (!id && req.method() === 'POST') {
        const { customer, ...said } = req.postDataJSON() as Partial<Body> & { customer?: unknown }; // `customer`: where he is, by the form of the two doors
        const c = await mockBackend.createCustomer({ ...BLANK, ...said });
        return await json(route, customer ? { ...c, customer: null } : c, 201);
      }
      if (!id) return await json(route, { items: (await mockBackend.listCustomers()).map((c) => ({ ...c, can_edit: manage })) });
      if (req.method() === 'DELETE') {
        await mockBackend.deleteCustomer(id, 0);
        return await route.fulfill({ status: 204, body: '' });
      }
      if (req.method() === 'PATCH') {
        const { base_revision, ...body } = req.postDataJSON() as Body & { base_revision: number };
        return await json(route, await mockBackend.updateCustomer(id, base_revision, body));
      }
      return await json(route, { ...(await mockBackend.getCustomer(id)), can_edit: manage });
    } catch (e) {
      const x = e as { status?: number; code?: string; message?: string };
      return refuse(route, x.status ?? 500, x.code ?? 'internal', x.message ?? '');
    }
  });
}

/** A customer without an account, put there as somebody else at the office would. */
export async function anotherCustomer(name: string): Promise<string> {
  return (await mockBackend.createCustomer({ ...BLANK, name })).id;
}
