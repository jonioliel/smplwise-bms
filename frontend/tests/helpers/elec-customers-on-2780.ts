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

const PLACE = { unit_id: 'u204', floor_id: 'f2', label: '204', kind: 'office', floor_name: 'קומה 2', building_name: 'בניין הדוגמה' };
const HOLDING = { id: 'h1', ...PLACE, building_id: 'b1', starts_on: '2026-01-01', ends_on: null, running: true, together: false };
const BLANK: Body = { name: '', customer_number: '', address: '', phone: '', email: '', tax_id: '', notes: '' };
const OWED = { to_pay: '0.00', open: 0, late: 0 };

export async function installCustomersOn(page: Page, perms: string[], own: Record<string, string>): Promise<void> {
  await installElectricityMock(page, { perms });
  await page.route('**/api/v1/me', (route) => json(route, {
    user: { id: 'u-elec', username: 'elec', display_name: 'דנה', source: 'ingress' }, channel: 'local', remote: null, bindings: [],
    permissions_installation: perms, permissions_any: perms, has_access: true, permission_revision: 1, bootstrap_state: 'done', modules: { customers: true },
  }));
  const card = (id: string, c: Billing) => ({
    id, kind: 'company', name: c.name, revision: c.revision, billing: { id: c.id, customer_number: c.customer_number, closed: false }, phone: c.phone, email: c.email, tax_id: c.tax_id, address: c.address,
    holdings: [HOLDING], contacts: [], elsewhere: false,
  });
  await page.route(/\/api\/v1\/customers(\/|$)/, async (route) => {
    const [id = '', part = ''] = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\/customers\/?/, '').split('/');
    if (id === 'overview') {
      const items = (await mockBackend.listCustomers()).map((c) => ({ id: own[c.id] ?? null, energy_customer_id: c.id, kind: own[c.id] ? 'company' : null, name: c.name, places: own[c.id] ? [PLACE] : [], bills: OWED }));
      return json(route, { items });
    }
    if (id === 'preview') return json(route, { makes: ['customer'], more: false, can_contact: true, same: [], customers: [], people: [], accounts: [] });
    const billing = Object.keys(own).find((k) => own[k] === id);
    const c = billing ? await mockBackend.getCustomer(billing).catch(() => null) : null;
    if (!c) return refuse(route, 404, 'not_found', 'הלקוח לא נמצא');
    if (part === 'parts') {
      return json(route, { can: { details: true, places: true }, people: [], bills: { ...OWED, items: [] }, use: { power: null, water: null }, meters: [{ id: 'm5', utility: 'power', name: 'גל-טק, משרד' }], dues: null, inquiries: null });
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
      if (!id) return await json(route, { items: await mockBackend.listCustomers() });
      if (req.method() === 'DELETE') {
        await mockBackend.deleteCustomer(id, 0);
        return await route.fulfill({ status: 204, body: '' });
      }
      if (req.method() === 'PATCH') {
        const { base_revision, ...body } = req.postDataJSON() as Body & { base_revision: number };
        return await json(route, await mockBackend.updateCustomer(id, base_revision, body));
      }
      return await json(route, await mockBackend.getCustomer(id));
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
