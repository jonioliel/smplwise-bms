import { expect, test, type Page } from '@playwright/test';
import { fmtDate } from '../src/electricity/elec-format';
import type { Turnover } from '../src/api/generated/wire-customer-turnover';
import { bills } from './customer-card-bills-mock';
import { ADMIN } from './page-access-fixtures';
import { gotoApp } from './helpers/app-ready';
import { nameOf } from './helpers/unit-types';
import { at } from './page-access-mock';

// CUSTOMERS-2790: the seams between the customer card, the turnover and the unit types - what one part leaves for another (invented customers only).
//   npx playwright test tests/customers-2790.spec.ts --workers=2

const place = (holding: string, unit: string, label: string): Turnover['place'] => ({
  holding_id: holding, unit_id: unit, floor_id: null, label, kind: 'shop', unit_name: nameOf('shop', label), floor_name: 'קומה 1', building_id: 'b1', building_name: 'מגדל האלה',
});
/** The company of the examples left its fourth place on 29 February 2024. */
const LEFT: Turnover = {
  id: 't1', created_at: '2024-03-02T08:00:00Z', side: 'leaving', customer: { id: 'c1', name: 'ענבר-גלים דפוס בע״מ' }, next: null, place: place('h3', 'u14', '4'), ends_on: '2024-02-29', starts_on: '2024-03-01',
  finals: [{ medium: 'energy', account_id: 'a1', bill_id: 'final-1', period: { from: '2024-02-01', to: '2024-02-29', days: 29 }, state: 'draft', total: '168.00' }], opened: [],
  undo: { possible: true, why: [], permanent: [{ code: 'phones_disconnected', text: 'הטלפונים שנותקו לא יחוברו מחדש.', card_id: 'c1-p1' }] },
};
const ENTERED: Turnover = {
  ...LEFT, id: 't2', side: 'entering', customer: null, next: { id: 'c2', name: 'נועה ברקת' }, place: place('h1', 'u412', '412'), ends_on: '2026-02-28', starts_on: '2026-03-01', finals: [],
  opened: [{ medium: 'energy', account_id: 'a2', name: 'חשמל 412', first_period_start: '2026-03-01', existing: false, by_hand: null }], undo: { possible: false, why: [{ code: 'other_card', text: 'הביטול נעשה מהכרטיס של הלקוח שעזב.' }], permanent: [] },
};

interface Sent { line: string; body: unknown }
/** The turnovers of one customer, as the server answers them; an undo takes the turnover away. */
async function turned(page: Page, customer: string, items: Turnover[] | 'broken'): Promise<Sent[]> {
  const sent: Sent[] = [];
  let kept = items === 'broken' ? [] : [...items];
  const json = (body: unknown, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) });
  await page.route(new RegExp(`/api/v1/customers/${customer}/turnovers(/|$)`), (route) => {
    const line = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    if (route.request().method() === 'POST') sent.push({ line, body: route.request().postDataJSON() as unknown });
    if (line.endsWith('/undo')) {
      const id = line.split('/').at(-2) ?? '';
      const [was] = kept.filter((t) => t.id === id);
      kept = kept.filter((t) => t.id !== id);
      return route.fulfill(json({ id, not_restored: was?.undo.permanent ?? [] }));
    }
    if (line.endsWith('/preview')) return route.fulfill(json({ code: 'turnover_blocked', user_message: 'לא עכשיו', details: {}, correlation_id: 'x' }, 409));
    return items === 'broken' ? route.fulfill(json({ code: 'internal', user_message: 'תקלה', details: {}, correlation_id: 'x' }, 500)) : route.fulfill(json({ items: kept }));
  });
  await page.route(/\/api\/v1\/energy\/accounts\/[^/]+\/bills$/, (route) => {
    sent.push({ line: new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, ''), body: route.request().postDataJSON() as unknown });
    return route.fulfill(json({ id: 'hand-1' }, 201));
  });
  return sent;
}
/** The card of a customer of the bills, at his units (a phone opens one part at a time). */
async function card(page: Page, id: string) {
  await gotoApp(page, at(`/infra/electricity/customers/e-${id}`));
  const view = page.locator('customer-card-view');
  await expect(view).toBeVisible();
  if (test.info().project.name === 'mobile') await view.locator('[data-open="units"]').click();
  await expect(view.locator('[data-part="units"]')).toBeVisible();
  return view.locator('[data-part="units"]');
}
/** The row of a turnover: the list of the units comes in pages where the room is small. */
async function rowOf(page: Page, id: string) {
  const units = page.locator('customer-card-view [data-part="units"]');
  const row = units.locator(`[data-turned="${id}"]`);
  const next = units.locator('[data-pager-next]');
  await expect(units.locator('[data-fit="units"] > *').first()).toBeVisible();
  for (let i = 0; i < 6 && !(await row.count()) && (await next.count()) && (await next.isEnabled()); i++) await next.click();
  return row;
}

test.describe('a turnover after its window was closed', () => {
  test('is undone from the card of who left, with one question before it', async ({ page }) => {
    await bills(page);
    const sent = await turned(page, 'c1', [LEFT]);
    await card(page, 'c1');
    const row = await rowOf(page, 't1');
    await expect(row).toContainText(`החלפה מיום ${fmtDate('2024-03-01')}`);
    await row.getByRole('button', { name: 'ביטול ההחלפה' }).click();
    const ask = page.locator('customer-turnover-dialog [data-undo-ask]');
    await expect(ask, 'what does not come back is said before the answer').toContainText('הטלפונים שנותקו לא יחוברו מחדש.');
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
    await expect(dialog.locator('[data-stage=choose]')).toBeVisible();
    await dialog.locator('[data-field=name]').fill('עומר דגן');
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
    await turned(page, 'c1', [{ ...LEFT, id: 't9' }, { ...LEFT, starts_on: null, undo: { possible: false, why: [{ code: 'changed_since', text: 'המקום או אחד החשבונות השתנו מאז ההחלפה.' }], permanent: [] } }]);
    await card(page, 'c1');
    await expect(await rowOf(page, 't9')).toBeVisible();
    await expect(await rowOf(page, 't1')).toHaveCount(0);
  });

  test('that could not be read leaves the card as it is', async ({ page }) => {
    await bills(page);
    await turned(page, 'c1', 'broken');
    const units = await card(page, 'c1');
    await expect(units.locator('[data-fit="units"] > *').first()).toBeVisible();
    await expect(page.locator('[data-turned]')).toHaveCount(0);
  });
});

test.describe('the customers page opens to whoever the server lets create a customer', () => {
  const MANAGER = { id: 'uri', name: 'אורי', permissions: [...new Set([...ADMIN.filter((p) => p !== 'energy.bills'), 'energy.view', 'energy.manage', 'tenants.view'])] };
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'who may enter does not depend on the size'));

  test('with the customer card on: the page is in the row, with the list and the way to a new customer, and no amount', async ({ page }) => {
    await bills(page, 'he', true, MANAGER);
    await gotoApp(page, at('/infra/electricity/customers'));
    await expect(page.locator('[data-infra-pages]').getByRole('tab', { name: 'לקוחות' })).toBeVisible();
    await expect(page.locator('[data-infra-pages]').getByRole('tab', { name: 'חיובים' }), 'the bills stay with the permission of the bills').toHaveCount(0);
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
