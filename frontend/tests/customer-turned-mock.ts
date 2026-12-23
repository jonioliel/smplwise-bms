import { expect, test, type Page } from '@playwright/test';
import type { Turnover } from '../src/api/generated/wire-customer-turnover';
import { CUSTOMERS } from '../src/customer-card/fixtures';
import type { Customer } from '../src/customer-card/model';
import { bills } from './customer-card-bills-mock';
import { cardWire } from './customer-card-wire';
import { gotoApp } from './helpers/app-ready';
import { nameOf } from './helpers/unit-types';
import { at } from './page-access-mock';

/** CUSTOMERS-2790: the turnovers on the card of a customer of the bills (invented customers only). */
const place = (holding: string, unit: string, label: string): Turnover['place'] => ({
  holding_id: holding, unit_id: unit, floor_id: null, label, kind: 'shop', unit_name: nameOf('shop', label), floor_name: 'קומה 1', building_id: 'b1', building_name: 'מגדל האלה',
});
/** The company of the examples left its fourth place on 29 February 2024. */
export const LEFT: Turnover = {
  id: 't1', created_at: '2024-03-02T08:00:00Z', side: 'leaving', customer: { id: 'c1', name: 'ענבר-גלים דפוס בע״מ' }, next: null, place: place('h3', 'u14', '4'), ends_on: '2024-02-29', starts_on: '2024-03-01',
  finals: [{ medium: 'energy', account_id: 'a1', bill_id: 'final-1', period: { from: '2024-02-01', to: '2024-02-29', days: 29 }, state: 'draft', total: '168.00' }], opened: [],
  undo: { possible: true, why: [], permanent: [{ code: 'phones_disconnected', text: 'הטלפונים שנותקו לא יחוברו מחדש.', card_id: 'c1-p1' }] },
};
export const ENTERED: Turnover = {
  ...LEFT, id: 't2', side: 'entering', customer: null, next: { id: 'c2', name: 'נועה ברקת' }, place: place('h1', 'u412', '412'), ends_on: '2026-02-28', starts_on: '2026-03-01', finals: [],
  opened: [{ medium: 'energy', account_id: 'a2', name: 'חשמל 412', first_period_start: '2026-03-01', existing: false, by_hand: null }], undo: { possible: false, why: [{ code: 'other_card', text: 'הביטול נעשה מהכרטיס של הלקוח שעזב.' }], permanent: [] },
};

export interface Sent { line: string; body: unknown }
/** The turnovers of one customer, as the server answers them; an undo takes the turnover away. */
export async function turned(page: Page, customer: string, items: Turnover[] | 'broken'): Promise<Sent[]> {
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
/** What is fetched when it is first opened, like the card and the window of the turnover: a busy machine served such a file after 7 seconds. */
export const FIRST = { timeout: 20_000 };
/** The card of a customer of the bills, at his units (a phone opens one part at a time). */
export async function card(page: Page, id: string, scheme: 'light' | 'dark' = 'light') {
  await gotoApp(page, at(`/infra/electricity/customers/e-${id}`, scheme));
  const view = page.locator('customer-card-view');
  await expect(view).toBeVisible(FIRST);
  if (test.info().project.name === 'mobile') await view.locator('[data-open="units"]').click();
  await expect(view.locator('[data-part="units"]')).toBeVisible();
  return view.locator('[data-part="units"]');
}
/** The row of a turnover: the list of the units comes in pages where the room is small. */
export async function rowOf(page: Page, id: string) {
  const units = page.locator('customer-card-view [data-part="units"]');
  const row = units.locator(`[data-turned="${id}"]`);
  const press = (way: string) => units.locator(`[data-pager-${way}]:not([disabled])`);
  let way = 'next';
  await expect(units.locator('[data-fit="units"] > *').first()).toBeVisible();
  // the pager can go away between the look and the press, when the list finds that all its rows have room; at the end it goes back, since a
  // page can go by before its rows are drawn
  await expect(async () => {
    if (!(await row.count())) {
      if (!(await press(way).count())) way = way === 'next' ? 'prev' : 'next';
      if (await press(way).count()) await press(way).click({ timeout: 2_000 });
    }
    await expect(row).toHaveCount(1, { timeout: 1_000 });
  }).toPass({ timeout: 20_000 });
  return row;
}

/** The turnover has no row: not on the page of the list that is shown, and not on any other. */
export async function noRow(page: Page, id: string) {
  const units = page.locator('customer-card-view [data-part="units"]');
  const row = units.locator(`[data-turned="${id}"]`);
  await expect(units.locator('[data-fit="units"] > *').first()).toBeVisible();
  for (const way of ['prev', 'next']) {
    const press = units.locator(`[data-pager-${way}]:not([disabled])`);
    while (await press.count()) {
      await expect(row).toHaveCount(0);
      await press.click({ timeout: 2_000 }).catch(() => undefined); // it can go away under the press, as in `rowOf`
    }
  }
  await expect(row).toHaveCount(0);
}

/** The first contact of the customer sees the bills up to the last day of who left. */
export async function limited(page: Page, lang: 'he' | 'en' = 'he', scheme: 'light' | 'dark' = 'light'): Promise<unknown[]> {
  await bills(page, lang);
  await turned(page, 'c1', []);
  const sent: unknown[] = [];
  let until: string | null = '2026-09-14';
  const wire = cardWire(CUSTOMERS.find((x) => x.id === 'c1') as Customer);
  await page.route('**/api/v1/tenants/units/*/cards', (route) => route.fulfill({ status: 200, contentType: 'application/json',
    body: JSON.stringify({ unit: null, cards: wire.contacts.filter((p) => route.request().url().includes(`/units/${p.unit_id}/`)).map((p) => ({ id: p.card_id, unit_id: p.unit_id, name: p.name, role: p.role })) }) }));
  await page.route(/\/api\/v1\/customers\/c1(\/contacts)?$/, async (route) => {
    if (route.request().method() !== 'GET') {
      sent.push(route.request().postDataJSON());
      until = null;
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...wire, contacts: wire.contacts.map((p, i) => (i ? p : { ...p, sees_bills: true, bills_until: until })) }) });
  });
  await gotoApp(page, at('/infra/electricity/customers/e-c1', scheme));
  const view = page.locator('customer-card-view');
  await expect(view).toBeVisible(FIRST);
  if (test.info().project.name === 'mobile') await view.locator('[data-open="people"]').click();
  else if (!(await view.locator('[data-part="people"]').isVisible())) await view.getByRole('tab').nth(1).click();
  return sent;
}
