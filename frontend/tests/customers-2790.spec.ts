import { expect, test, type Page } from '@playwright/test';
import { CUSTOMERS, customerOf } from '../src/customer-card/fixtures';
import { fmtDate } from '../src/electricity/elec-format';
import { bills } from './customer-card-bills-mock';
import { residents } from './customer-card-residents-mock';
import { cardWire, rowsWire } from './customer-card-wire';
import { ENTERED, FIRST, LEFT, card, limited, noRow, rowOf, turned } from './customer-turned-mock';
import { ADMIN } from './page-access-fixtures';
import { gotoApp } from './helpers/app-ready';
import { at } from './page-access-mock';
import { settle } from './helpers/settle';

// CUSTOMERS-2790: the seams between the customer card, the turnover and the unit types - what one part leaves for another (invented customers only).
//   npx playwright test tests/customers-2790.spec.ts --workers=2

test.describe('a turnover after its window was closed', () => {
  test('is undone from the card of who left, with one question before it', async ({ page }) => {
    await bills(page);
    const sent = await turned(page, 'c1', [LEFT]);
    await card(page, 'c1');
    const row = await rowOf(page, 't1');
    await expect(row).toContainText(`החלפה מיום ${fmtDate('2024-03-01')}`);
    await row.getByRole('button', { name: 'ביטול ההחלפה' }).click();
    const ask = page.locator('customer-turnover-dialog [data-undo-ask]');
    await expect(ask, 'what does not come back is said before the answer').toContainText('הטלפונים שנותקו לא יחוברו מחדש.', FIRST);
    expect(sent, 'nothing was done yet').toEqual([]);
    await ask.locator('[data-undo-yes]').click();
    await expect(page.locator('customer-turnover-dialog [data-undone]')).toBeVisible();
    expect(sent.map((s) => s.line)).toEqual(['customers/c1/turnovers/t1/undo']);
    await page.locator('customer-turnover-dialog [data-shut]').click();
    await expect(page.locator('customer-turnover-dialog sw-dialog')).toHaveCount(0);
    await expect(page.locator('customer-card-view [data-part="units"]')).toBeVisible();
    await expect(page.locator('[data-turned]'), 'the card was read again').toHaveCount(0);
  });

  test('says why when the server does not let it be undone, and has no key', async ({ page }) => {
    await bills(page);
    await turned(page, 'c1', [{ ...LEFT, undo: { possible: false, why: [{ code: 'bill_issued', text: 'חשבון מההחלפה הזו כבר הופק.' }], permanent: [] } }]);
    await card(page, 'c1');
    const row = await rowOf(page, 't1');
    await expect(row).toContainText('חשבון מההחלפה הזו כבר הופק.');
    await expect(row.getByRole('button')).toHaveCount(0);
  });

  test('on the card of who entered: from which day and where the undo is, and nobody else is named', async ({ page }) => {
    await bills(page);
    await turned(page, 'c2', [ENTERED]);
    await card(page, 'c2');
    const row = await rowOf(page, 't2');
    await expect(row).toContainText(`החלפה מיום ${fmtDate('2026-03-01')}`);
    await expect(row).toContainText('הביטול נעשה מהכרטיס של הלקוח שעזב.');
    await expect(row.getByRole('button')).toHaveCount(0);
  });

  test('left the place empty: the next customer is chosen from the card of who left', async ({ page }) => {
    await bills(page);
    const sent = await turned(page, 'c1', [{ ...LEFT, starts_on: null }]);
    await card(page, 'c1');
    const row = await rowOf(page, 't1');
    await expect(row).toContainText('עוד לא נבחר מי נכנס.');
    await expect(row.getByRole('button', { name: 'ביטול ההחלפה' }), 'and it can be undone as well').toBeVisible();
    await row.getByRole('button', { name: 'בחירת הלקוח הבא' }).click();
    const dialog = page.locator('customer-turnover-dialog');
    await expect(dialog.locator('[data-stage=choose]')).toBeVisible(FIRST);
    await dialog.locator('[data-field=name]').fill('עומר דגן');
    await dialog.locator('[data-field=starts]').fill('2024-03-01');
    await dialog.locator('[data-look]').click();
    await expect.poll(() => sent.length).toBe(1);
    expect(sent[0]?.line).toBe('customers/c1/turnovers/preview');
    expect(sent[0]?.body, 'on the place he left, and his last day stays').toMatchObject({ holding_id: 'h3', starts_on: '2024-03-01', next: { name: 'עומר דגן' } });
    expect(sent[0]?.body).not.toHaveProperty('ends_on');
  });

  test('days of who entered that no run will ever bill get their draft from the card', async ({ page }) => {
    await bills(page);
    const days = { from: '2026-03-01', to: '2026-03-31', days: 31 };
    const sent = await turned(page, 'c2', [{ ...ENTERED, opened: [{ medium: 'energy', account_id: 'a2', name: 'חשמל 412', first_period_start: '2026-03-01', existing: false, by_hand: days }] }]);
    await card(page, 'c2');
    const row = await rowOf(page, 't2');
    await expect(row).toContainText(`אין עדיין חשבון לימים ${fmtDate('2026-03-01')} עד ${fmtDate('2026-03-31')}`);
    await row.getByRole('button', { name: 'יצירת טיוטה' }).click();
    await expect.poll(() => sent.length).toBe(1);
    expect(sent[0]?.line).toBe('energy/accounts/a2/bills');
    expect(sent[0]?.body).toMatchObject({ period: { from: '2026-03-01', to: '2026-03-31' } });
    await expect(page).toHaveURL(/#\/infra\/electricity\/bills\/hand-1$/);
  });

  test('of one place that passed on in two steps: the last step alone', async ({ page }) => {
    await bills(page);
    await turned(page, 'c1', [{ ...LEFT, id: 't9' }, { ...LEFT, starts_on: null, undo: { possible: false, why: [{ code: 'changed_since', text: 'המקום או אחת מקבוצות המונים השתנו מאז ההחלפה.' }], permanent: [] } }]);
    await card(page, 'c1');
    await expect(await rowOf(page, 't9')).toBeVisible();
    await noRow(page, 't1');
  });

  test('that could not be read leaves the card as it is', async ({ page }) => {
    await bills(page);
    await turned(page, 'c1', 'broken');
    const units = await card(page, 'c1');
    await expect(units.locator('[data-fit="units"] > *').first()).toBeVisible();
    await expect(page.locator('[data-turned]')).toHaveCount(0);
  });
});

/** The water module on; `customers`: the customers of the bills, as the water answers them. */
async function water(page: Page, customers: unknown[] = []) {
  await bills(page, 'he', true, { id: 'uri', name: 'אורי', permissions: [...ADMIN, 'water.view', 'water.bills', 'water.manage', 'energy.view', 'energy.bills', 'energy.manage', 'tenants.view', 'tenants.manage'] });
  const json = (body: unknown) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  await page.route('**/api/v1/infra/water/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    return route.fulfill(json(path.endsWith('/status')
      ? { enabled: true, can_view: true, can_manage: true, can_configure: true, can_ack: true, can_bills: true, meters: 1, time_zone: 'Asia/Jerusalem', night_from: '00:00', night_to: '05:00' } : { items: path.endsWith('/customers') ? customers : [] }));
  });
}

for (const door of ['electricity', 'water'] as const) {
  test(`the list of the ${door} knows what was done in the card, without loading the page again`, async ({ page }) => {
    if (door === 'water') await water(page);
    else await bills(page);
    const sent = await turned(page, 'c1', [LEFT]);
    const there = rowsWire().items[0];
    const came = { ...there, id: 'n1', energy_customer_id: null, name: 'רות אלמוג' };
    const json = (items: unknown[]) => ({ status: 200, contentType: 'application/json', body: JSON.stringify({ items }) });
    await page.route('**/api/v1/customers/overview', (route) => route.fulfill(json(sent.length ? [there, came] : [there])));
    await gotoApp(page, at(`/infra/${door}/customers/e-c1`));
    await expect(page.locator('customer-card-view')).toBeVisible(FIRST);
    if (test.info().project.name === 'mobile') await page.locator('customer-card-view [data-open="units"]').click();
    let answer = () => {};
    const waits = new Promise<void>((done) => (answer = done));
    await page.route('**/turnovers/t1/undo', async (route) => {
      await waits;
      return route.fallback();
    });
    await (await rowOf(page, 't1')).getByRole('button', { name: 'ביטול ההחלפה' }).click();
    await page.locator('customer-turnover-dialog [data-undo-yes]').click(FIRST);
    const shut = page.locator('customer-turnover-dialog [data-shut]');
    await expect(shut, 'the window stays until the server answered: closed before it, the card and the list would keep what they had').toBeDisabled();
    answer();
    await shut.click();
    await expect(page.locator('customer-turnover-dialog sw-dialog')).toHaveCount(0);
    await page.getByRole('link', { name: 'כל הלקוחות' }).click();
    await expect(page).toHaveURL(new RegExp(`/infra/${door}/customers$`));
    await expect(page.getByText('רות אלמוג').filter({ visible: true }).first()).toBeVisible();
  });
}

test('the card of a customer with one unit opens the turnover, on a phone as well', async ({ page }) => {
  await bills(page);
  await turned(page, 'c7', []);
  await card(page, 'c7');
  const key = page.locator('customer-card-view [data-turnover]');
  await expect(key).toHaveText('החלפת לקוח');
  await expect(key).toHaveCount(1);
  await key.click();
  await expect(page.locator('customer-turnover-dialog [data-stage="choose"]')).toBeVisible(FIRST);
});

test('a stay the server does not let this person turn over has no key, whatever else he may do', async ({ page }) => {
  await bills(page);
  await turned(page, 'c7', []);
  const wire = cardWire(customerOf('c7', 'demo'));
  await page.route(/\/api\/v1\/customers\/c7$/, (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...wire, may: { ...wire.may, turns: [] } }) }));
  const units = await card(page, 'c7');
  await expect(units.getByRole('listitem').first()).toBeVisible();
  await expect(page.locator('customer-card-view').locator('[data-turnover], [data-turnover-hint]')).toHaveCount(0);
});

test('the last 24 hours in the card: the hour that has begun again is a bar of its own', async ({ page }) => {
  await bills(page);
  await page.route('**/api/v1/energy/meters/*/series*', (route) => {
    const url = new URL(route.request().url());
    if (url.searchParams.get('step') !== '1h') return route.fallback();
    const first = Math.floor(Date.parse(url.searchParams.get('from') ?? '') / 3_600_000); // the server answers from the beginning of the hour
    const items = Array.from({ length: 25 }, (_, i) => ({ start: new Date((first + i) * 3_600_000).toISOString(), kwh: 1 }));
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items }) });
  });
  await gotoApp(page, at('/infra/electricity/customers/e-c7'));
  const view = page.locator('customer-card-view');
  await expect(view).toBeVisible();
  if (test.info().project.name === 'mobile') await view.locator('[data-open="use"]').click();
  else if (test.info().project.name === 'tablet') await view.getByRole('tab').nth(1).click();
  await view.locator('customer-meter-use [data-range="hours"]').click();
  const bars = view.locator('customer-meter-use svg.chart rect.bar');
  await expect(bars).toHaveCount(25);
  const heights = await bars.evaluateAll((all) => all.map((e) => e.getAttribute('height')));
  expect(new Set(heights).size, 'one unit in each hour, and no hour is counted with the same hour of yesterday').toBe(1);
});

test('the customers of the water: where each one is, and whoever has no bills yet, as in the electricity', async ({ page }) => {
  const [c2] = CUSTOMERS.filter((c) => c.id === 'c2');
  await water(page, [{ id: 'e-c2', customer_number: c2?.number, name: c2?.name, revision: 1, account_count: 1, energy_account_count: 1, address: '', phone: '', email: '', tax_id: '', notes: '', open_balance: '0.00' }]);
  const rows = rowsWire().items;
  const [there] = rows.filter((r) => r.id === 'c2');
  await page.route('**/api/v1/customers/overview', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items: [there, { ...there, id: 'n1', energy_customer_id: null, name: 'רות אלמוג', bills: null }] }) }));
  await gotoApp(page, at('/infra/water/customers'));
  const row = (id: string) => page.locator(`water-customers-page [data-customer-row="${id}"]:visible`);
  const place = there?.places[0]?.unit_name?.he ?? '';
  expect(place).not.toBe('');
  await expect(row('e-c2')).toContainText(place, { timeout: 20_000 });
  await expect(row('card/n1')).toContainText('רות אלמוג');
  await expect(row('card/n1')).toContainText(place);
  await row('card/n1').click();
  await expect(page).toHaveURL(/water\/customers\/card\/n1$/);
});

test('a new customer in the water who replaces somebody: his card opens, as in the electricity', async ({ page }) => {
  await water(page);
  await turned(page, 'c2', []);
  await gotoApp(page, at('/infra/water/customers/new'));
  const form = page.locator('water-customers-page customer-create-dialog');
  await expect(form.locator('[data-new-customer-form]')).toBeAttached({ timeout: 20_000 });
  await form.evaluate((e) => e.dispatchEvent(new CustomEvent('turned', { detail: { id: 'c2' } })));
  await expect(page).toHaveURL(/water\/customers\/e-c2$/);
  await expect(page.locator('water-customers-page customer-card-view')).toBeVisible(FIRST);
});

test('the residents: a unit with a customer and without residents is not called empty, as in the turnover', async ({ page }) => {
  await residents(page, true);
  let customer = true;
  await page.route('**/api/v1/tenants/units/u412/cards', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ unit: { id: 'u412', kind: 'apartment' }, cards: [] }) }));
  await page.route('**/api/v1/customers/overview', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(customer ? rowsWire() : { items: [] }) }));
  await gotoApp(page, at('/tenants/residents?building=b1&unit=u412'));
  const empty = page.locator('sw-app tenants-residents [data-empty-unit] b');
  await expect(empty).toHaveText('אין דיירים', { timeout: 20_000 });
  customer = false;
  await page.reload();
  await expect(empty, 'and without a customer it is empty, as before').toHaveText('היחידה ריקה', { timeout: 20_000 });
});

test.describe('who receives the bills after a turnover', () => {
  test('the card says up to which day', async ({ page }) => {
    await limited(page);
    await expect(page.locator('customer-card-view [data-part="people"]')).toContainText(`מקבל חשבונות עד ${fmtDate('2026-09-14')}`);
  });

  test('the limit is taken away from the list of contacts, and the mark stays', async ({ page }) => {
    const sent = await limited(page);
    await page.locator('customer-card-view [data-add="card-add-person"]').click();
    const row = page.locator('customer-card-changes [data-person]').first();
    await expect(row).toContainText(`עד ${fmtDate('2026-09-14')}`);
    await settle(page);
    for (const text of await row.locator('.tx > *').all()) expect(await text.evaluate((e) => e.scrollWidth - e.clientWidth), 'who it is, and up to when, is read whole').toBeLessThanOrEqual(0);
    await row.getByRole('button', { name: 'להסיר את ההגבלה' }).click();
    await expect.poll(() => sent).toMatchObject([{ sees_bills: true }]);
    await expect(row.getByRole('button', { name: 'להסיר את ההגבלה' })).toHaveCount(0);
    await expect(row.locator('sw-checkbox').last()).toHaveJSProperty('checked', true);
  });
});

test.describe('the customers page opens to whoever the server lets create a customer', () => {
  const MANAGER = { id: 'uri', name: 'אורי', permissions: [...new Set([...ADMIN.filter((p) => p !== 'energy.bills'), 'energy.view', 'energy.manage', 'tenants.view'])] };
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'who may enter does not depend on the size'));

  test('with the customer card on: the page is in the row, with the list and the way to a new customer, and no amount', async ({ page }) => {
    await bills(page, 'he', true, MANAGER);
    await gotoApp(page, at('/infra/electricity/customers'));
    await expect(page.locator('[data-infra-pages]').getByRole('tab', { name: 'לקוחות' })).toBeVisible();
    await expect(page.locator('[data-infra-pages]').getByRole('tab', { name: 'חשבונות' }), 'the bills stay with the permission of the bills').toHaveCount(0);
    await expect(page.locator('customer-list-view [data-customer-row]').first()).toBeVisible();
    await expect(page.locator('customer-list-view a[href$="/customers/new"]')).toBeVisible();
  });

  test('with it off: as it always was, for the permission of the bills alone', async ({ page }) => {
    await bills(page, 'he', false, MANAGER);
    await gotoApp(page, at('/infra/electricity/customers'));
    await expect(page.locator('[data-elec="customers"][data-state="forbidden"]')).toBeVisible();
    await expect(page.locator('[data-infra-pages]').getByRole('tab', { name: 'לקוחות' })).toHaveCount(0);
  });
});
