import { expect, test, type Page } from '@playwright/test';
import { residents } from './customer-card-residents-mock';
import { installGeneratorMock } from './generator-mocks';
import { gotoApp } from './helpers/app-ready';
import { settle } from './helpers/settle';
import { ADMIN } from './page-access-fixtures';
import { at, installPageAccessMock } from './page-access-mock';

// CUSTOMER-CARD-2780: with `customers.enabled` off (the default) the four screens the card touched are the screens of today: the server is not
// asked about customers, nothing new is drawn, and an address made for the card opens the screen as it always did.
//   npx playwright test tests/customer-card-off-2780.spec.ts --workers=1
const NEW = 'customer-list-view, customer-card-page, customer-match-page, customer-unit-strip, customer-card-view';
const BILLS = { id: 'uri', name: 'אורי', permissions: [...new Set([...ADMIN, 'energy.view', 'energy.bills', 'energy.manage'])] };
const CUSTOMER = { id: 'c1', customer_number: '1042', name: 'ענבר גל', revision: 1, account_count: 1, address: 'הדקל 4', phone: '050-0000000', email: 'inbar@example.com', tax_id: '', notes: '' };
const ENERGY = {
  'energy/customers': { items: [CUSTOMER] }, 'energy/customers/c1': { ...CUSTOMER, accounts: [{ id: 'a1', name: 'חשמל, דירה 412', status: 'active' }], bills: [] }, 'energy/customers/next-number': { customer_number: '1043' },
};

/** Every request for the new routes; none is made while the switch is off. */
function asked(page: Page): string[] {
  const out: string[] = [];
  page.on('request', (r) => {
    const p = new URL(r.url()).pathname;
    if (/\/api\/v1\/customers(\/|$)/.test(p)) out.push(p);
  });
  return out;
}

test('off: the customers of the electricity are the list and the form of today', async ({ page }) => {
  const calls = asked(page);
  await installPageAccessMock(page, { person: BILLS, extra: ENERGY });
  await gotoApp(page, at('/infra/electricity/customers'));
  await expect(page.locator('[data-elec-list] [data-customer-row="c1"]')).toBeVisible();
  await expect(page.locator('[data-elec="customers"].linked, .body[data-fill]')).toHaveCount(0);
  await page.locator('[data-customer-row="c1"] a').click();
  const form = page.locator('[data-customer-card]');
  for (const f of ['name', 'customer_number', 'tax_id', 'address', 'phone', 'email', 'notes']) await expect(form.locator(`#f-${f}`), f).toBeVisible();
  await expect(form.locator('[data-customer-accounts] a')).toHaveCount(1);
  await expect(form.locator('[data-save]')).toBeVisible();
  await expect(form.locator('[data-delete]')).toBeVisible();
  await expect(page.locator(NEW)).toHaveCount(0);
  expect(calls).toEqual([]);
});

test('off: a new account starts with a new customer, whatever the address says', async ({ page }) => {
  const calls = asked(page);
  await installPageAccessMock(page, { person: BILLS, extra: { ...ENERGY, 'energy/meters': { items: [] }, 'energy/tariffs': { items: [] }, 'energy/vat-rates': { current: null, items: [] } } });
  await gotoApp(page, at('/infra/electricity/accounts/new?customer=c1'));
  const wizard = page.locator('elec-account-wizard');
  await expect(wizard.locator('[data-elec="wizard"]')).toHaveAttribute('data-state', 'ready');
  expect(await wizard.evaluate((el) => {
    const w = el as unknown as { customerId: string; custMode: string; existingId: string };
    return [w.customerId, w.custMode, w.existingId];
  })).toEqual(['', 'new', '']);
  expect(calls).toEqual([]);
});

test('off: the residents of a unit have no customer over them, and the card has no address there', async ({ page }) => {
  const calls = asked(page);
  await residents(page, false);
  await gotoApp(page, at('/tenants/residents?building=b1&unit=u412'));
  const screen = page.locator('sw-app tenants-residents');
  await expect(screen.locator('.kpis')).toBeAttached({ timeout: 20_000 });
  await expect(screen.locator('[data-tenants-unit="u412"]'), 'an address opens no unit, as today').toHaveCount(0);
  if (test.info().project.name === 'mobile') await screen.locator('sw-segmented.steps').getByText('הבניין').click();
  await screen.locator('tenants-residents-picture button.u[data-unit="u412"]').click();
  await expect(screen.locator('[data-unit-row]').first(), 'the list of units keeps its general heading').toBeAttached();
  await expect(screen.locator('[data-unit-customer]')).toHaveCount(0);
  const count = screen.locator('[data-unit-row] [data-unit-count]').first();
  await expect(count, 'how many live there comes first').toHaveText(/^(\d+ (דיירים|עסקים)|דייר אחד|עסק אחד)$/); // COUNT-BY-TYPE-2810: by the unit's type
  if (test.info().project.name === 'desktop') {
    await settle(page);
    const [own, line] = await count.evaluate((el) => [el, (el.closest('small') ?? el.parentElement) as Element].map((x) => x.getBoundingClientRect().toJSON() as DOMRect));
    expect(own?.width, 'and is never cut: it stands whole inside its line').toBeGreaterThan(0);
    expect(own?.left).toBeGreaterThanOrEqual((line?.left ?? 0) - 1);
    expect(own?.right).toBeLessThanOrEqual((line?.right ?? 0) + 1);
  }
  await expect(screen.locator('[data-tenants-unit="u412"]')).toBeAttached();
  await expect(page.locator(NEW)).toHaveCount(0);
  await gotoApp(page, at('/tenants/residents/customer/k1'));
  await expect(page.locator('sw-app tenants-residents .kpis')).toBeAttached();
  await expect(page.locator(NEW)).toHaveCount(0);
  expect(calls).toEqual([]);
});

test('off: the inquiries open on their list, whatever the address says', async ({ page }) => {
  const calls = asked(page);
  const read: string[] = [];
  const row = { id: 'q1', building_id: 'b1', building: 'בניין הדקל', unit_id: 'u3', unit: '3', card_id: 'c3', card_name: 'נועה לדוגמה', card_removed: false, addressed_to: 'management', subject: 'נזילה בחדר המדרגות', state: 'open', new: false, photos: 0,
    ticket: null, created_at: '2026-12-15T07:40:00Z', updated_at: '2026-12-15T07:40:00Z', last_resident_at: '2026-12-15T07:40:00Z', revision: 1 };
  await installGeneratorMock(page, { perms: ['tenants.view', 'tenants.inbox', 'notices.view'], count: 0, modules: { tickets: false, notices: true, tenants: true, tenants_kind: 'residential' } as unknown as { tickets: boolean } });
  await page.route('**/api/v1/tenants/**', (route) => {
    const p = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    if (p.startsWith('tenants/inquiries/')) read.push(p);
    const body = p === 'tenants/summary' ? { kind: 'residential', buildings: [], can: {} } : p === 'tenants/inquiry-replies' ? { can_edit: false, replies: [] }
      : p === 'tenants/inquiries' ? { inquiries: [row], next: null, counts: { new: 0, open: 1, answered: 0, closed: 0 } } : null;
    return route.fulfill({ status: body ? 200 : 404, contentType: 'application/json', body: JSON.stringify(body ?? { code: 'not_found', user_message: 'x', retryable: false, correlation_id: 'm', details: {} }) });
  });
  await gotoApp(page, at('/tenants/inquiries?inquiry=q1'));
  await expect(page.locator('sw-app tenants-inbox [data-inquiry="q1"]')).toBeVisible({ timeout: 20_000 }); // the page is fetched first
  await expect(page.locator('sw-app tenants-inbox [data-conversation]')).toHaveCount(0);
  expect(read, 'no inquiry is opened by itself').toEqual([]);
  expect(calls).toEqual([]);
});
