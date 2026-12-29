import type { Page, Route } from '@playwright/test';
import { FLOORS, BUILDING, TODAY, peopleOf, reachOf } from '../src/customer-card/fixtures';
import { previewWire, rowsWire, unitWire } from './customer-card-wire';
import { installGeneratorMock } from './generator-mocks';
import { english } from './helpers/page-lang';

// CUSTOMER-CARD-2780: the residents screen of the real app on the invented customers, with the customer card's switch off or on.
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

/** The people whose home the unit is, as the residents screen gets them. */
const cardsOf = (unit: string) => peopleOf(unit, 'demo').map((c, i) => ({
  id: `${unit}-${i}`, unit_id: unit, name: c.name, role: c.role === 'owner' ? 'owner' : 'tenant', phone_masked: c.phone ? `••••••${c.phone.slice(-2)}` : null, wa_consent: 'yes', lives_from: null, lives_until: null, lang: 'he', revision: 1,
  app: { state: c.app ? 'paired' : 'none', link_sent_at: null, devices: c.app ? 1 : 0 },
}));

/** `more`: what the person may do beside the residents. `only`: exactly what he may do, without changing the residents (CUSTOMER-ROLE-2800). `now`: what else is on a card at the moment it is read. */
export async function residents(page: Page, customers: boolean, lang: 'he' | 'en' = 'he', more: readonly string[] = [], only?: readonly string[], now: () => Record<string, unknown> = () => ({})) {
  const keeps = !only || only.includes('tenants.manage');
  // the invented customers live at the end of 2026, and the strip writes a month of this year without its year: on the real clock its labels grow on 1 January
  await page.clock.setFixedTime(new Date(`${TODAY}T10:00:00+02:00`));
  await installGeneratorMock(page, { perms: only ? [...only] : ['tenants.view', 'tenants.manage', 'tenants.reveal', 'notices.view', ...more], count: 0, modules: { tickets: false, notices: true, tenants: true, tenants_kind: 'mixed', customers } as unknown as { tickets: boolean } });
  if (lang === 'en') await english(page);
  await page.route('**/api/v1/customers/units/**', (route) => json(route, unitWire(new URL(route.request().url()).pathname.split('/').pop() ?? '')));
  await page.route('**/api/v1/customers/overview', (route) => json(route, rowsWire()));
  await page.route('**/api/v1/customers/preview', (route) => {
    const body = route.request().postDataJSON() as { unit_id?: string; customer: { accounts?: unknown[] } };
    return json(route, previewWire(body.unit_id ?? '', body.customer));
  });
  const units = FLOORS.flatMap((f) => f.units);
  const cards = units.reduce((n, u) => n + u.cards, 0);
  const by = (r: string) => [...reachOf('demo').values()].filter((u) => u.reach === r).reduce((n, u) => n + u.cards, 0);
  await page.route('**/api/v1/tenants/**', async (route) => {
    const p = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    if (p === 'tenants/summary') {
      return json(route, { kind: 'mixed', buildings: [{ id: 'b1', name: BUILDING, site_id: 's1', site_name: BUILDING, kind: 'mixed', floors: FLOORS.length, units: units.length, cards, committee: false, can_manage: keeps, sees_phones: keeps }],
        can: { view: true, manage: keeps, structure: keeps, phones: keeps, file: false, file_export: false, reveal: keeps, messages_send: false, messages_urgent: false, receipts: false, inbox: false, inbox_committee: false, payments_view: false, payments_manage: false, committee: false, configure: false } });
    }
    if (p === 'tenants/buildings/b1/structure') return json(route, { building_id: 'b1', revision: 'r1', floors: FLOORS });
    if (p === 'tenants/buildings/b1/residents') {
      return json(route, { building_id: 'b1', limits: { phones_per_unit: 4, devices_per_phone: 2 }, sees_phones: keeps, can_manage: keeps, committee: false, counts: { units: units.length, cards, app: by('app'), wa: by('wa'), none: by('none'), link_sent: 2, former: 1 },
        floors: FLOORS.map((f) => ({ id: f.id, cards: f.units.reduce((n, u) => n + u.cards, 0) })), units: [...reachOf('demo').values()] });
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
        link_sent_count: 0, note: '', created_at: '2026-03-01T08:00:00Z', updated_at: '2026-03-01T08:00:00Z', ...now() } });
    }
    return json(route, { code: 'not_found', user_message: 'לא נמצא', details: {} }, 404);
  });
}
