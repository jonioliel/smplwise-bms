import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { bills } from './customer-card-bills-mock';
import { customerOf } from '../src/customer-card/fixtures';
import { residents } from './customer-card-residents-mock';
import { headOf, unitWire } from './customer-card-wire';
import { gotoApp } from './helpers/app-ready';
import { at } from './page-access-mock';

// CUSTOMER-CARD-2780: the real screens of the electricity and of the settings with the customer card's switch on, on the invented customers.
// Pictures too, in Hebrew, English and the dark, with SW_EVIDENCE=1:
//   npx playwright test tests/customer-card-on-2780.spec.ts --workers=1
const OUT = process.env.SW_SHOTS || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs', 'design', 'evidence', 'CUSTOMER-CARD-2780');
const PICTURES = process.env.SW_EVIDENCE === '1';
const LOOKS = PICTURES ? ([['he', 'light'], ['en', 'light'], ['he', 'dark']] as const) : ([['he', 'light']] as const);
type Look = readonly ['he' | 'en', 'light' | 'dark'];

const shot = async (page: Page, name: string, [lang, scheme]: Look) => {
  if (!PICTURES) return;
  mkdirSync(OUT, { recursive: true });
  await page.waitForTimeout(500);
  await expect(page.locator('[data-perf-probe]'), 'the drawing speed is measured once after the page opens').toHaveCount(0);
  await page.screenshot({ path: path.join(OUT, `${name}${lang === 'he' ? '' : `-${lang}`}${scheme === 'light' ? '' : '-dark'}-${test.info().project.name}.png`) });
};
/** Nothing sticks out of the screen, and no figure of the part is cut. */
const whole = async (page: Page, part: Locator) => {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scroll').toBe(true);
  const box = await part.boundingBox();
  expect((box?.x ?? -1) >= -1 && (box?.x ?? 0) + (box?.width ?? 9999) <= (page.viewportSize()?.width ?? 0) + 1, 'the part is inside the screen').toBe(true);
};

for (const look of LOOKS) {
  const name = look.join(' ');
  const phone = () => test.info().project.name === 'mobile';

  test(`on: the customers of the electricity, the card of one and the form he always had, ${name}`, async ({ page }) => {
    await bills(page, look[0]);
    await gotoApp(page, at('/infra/electricity/customers', look[1]));
    const list = page.locator('customer-list-view');
    await expect(list.locator('[data-customer-row]').first()).toBeVisible();
    await expect(list.locator('[data-open-match]')).toBeVisible();
    await whole(page, list);
    await shot(page, '05-customers-real', look);

    await gotoApp(page, at('/infra/electricity/customers/e-c1', look[1]));
    const card = page.locator('customer-card-view');
    await expect(card.locator(phone() ? '[data-edit]' : '[data-part]').first()).toBeVisible();
    await expect(page.locator('customer-card-page [data-back]')).toBeVisible();
    await whole(page, card);
    await shot(page, '01-card-company-real', look);

    await gotoApp(page, at('/infra/electricity/customers/e-c1?edit=1', look[1]));
    const form = page.locator('[data-customer-card]');
    for (const f of ['name', 'customer_number', 'tax_id', 'address', 'phone', 'email', 'notes']) await expect(form.locator(`#f-${f}`), f).toBeAttached();
    await expect(form.locator('[data-save]')).toBeAttached();
    await expect(form.locator('[data-delete]')).toBeAttached();
    await expect(form.locator('[data-customer-accounts] a')).toHaveCount(1);
    await shot(page, '02-edit-real', look);
  });

  test(`on: the card of a person, ${name}`, async ({ page }) => {
    await bills(page, look[0]);
    await gotoApp(page, at('/infra/electricity/customers/e-c2', look[1]));
    const card = page.locator('customer-card-view');
    await expect(card.locator(phone() ? '[data-edit]' : '[data-part]').first()).toBeVisible();
    await whole(page, card);
    await shot(page, '01b-card-person-real', look);
  });

  test(`on: the first matching, one yes is sent once, ${name}`, async ({ page }) => {
    const mock = await bills(page, look[0]);
    await gotoApp(page, at('/infra/electricity/customers/match', look[1]));
    const match = page.locator('customer-match-view');
    await expect(match.locator('[data-pair]').first()).toBeVisible();
    await whole(page, match);
    await shot(page, '08-match-real', look);
    if (phone()) await match.locator('[data-pair] button').first().click();
    await match.locator('[data-same]').click();
    await expect.poll(() => mock.writes.length).toBe(1);
    expect(mock.writes[0]?.line).toBe('POST customers/suggestions');
    expect(mock.writes[0]?.body.items).toEqual([expect.objectContaining({ same: true, energy_customer_id: expect.stringMatching(/^e-/), unit_id: expect.any(String) })]);
  });

  test(`on: a new customer from the bills is saved with his place, ${name}`, async ({ page }) => {
    const mock = await bills(page, look[0]);
    await gotoApp(page, at('/infra/electricity/customers/new', look[1]));
    const form = page.locator('customer-create-dialog');
    await form.locator('[data-f="name"]').fill('תמר ניב');
    await form.locator('[data-f="phone"]').fill('050-555-0199');
    if (phone()) await form.locator('[data-next]').click();
    await form.locator('sw-chip-choice').getByText('407').first().click();
    if (phone()) await form.locator('[data-next]').click();
    await expect(form.locator('[data-makes]')).toHaveAttribute('data-makes', /customer/);
    await whole(page, form.locator('[data-new-customer-form]'));
    await shot(page, '06-new-customer-real', look);
    await form.locator('[data-save]').click();
    await expect.poll(() => mock.writes.map((w) => w.line)).toEqual(['POST energy/customers']);
    expect(mock.writes[0]?.body).toMatchObject({ name: 'תמר ניב', phone: '050-555-0199', customer: { place: { unit_ids: ['u407'] } } });
  });

  test(`on: a unit that two customers share shows both, each with the way to his card, ${name}`, async ({ page }) => {
    await residents(page, true, look[0]);
    await page.route('**/api/v1/customers/units/u412', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...unitWire('u412'), others: 1, also: [headOf(customerOf('c4', 'demo'))] }) }));
    await gotoApp(page, at('/tenants/residents?building=b1&unit=u412', look[1]));
    const strip = page.locator('sw-app tenants-residents customer-unit-strip');
    await expect(strip.locator('[data-customer]')).toHaveCount(2);
    for (const id of ['c2', 'c4']) await expect(strip.locator(`a[href="#/tenants/residents/customer/${id}"]`), id).toBeVisible();
    await whole(page, strip);
    expect(await strip.locator('[data-before]').evaluateAll((all) => all.every((p) => p.scrollHeight <= p.clientHeight + 1)), 'who was there before is a whole line').toBe(true);
    await shot(page, '03b-two-customers', look);
  });

  test(`the switch in the settings: said what it does, saved when pressed, and the screens follow, ${name}`, async ({ page }) => {
    const mock = await bills(page, look[0], false);
    await gotoApp(page, at('/system/tenants', look[1]));
    const row = page.locator('customer-card-setting');
    await expect(row.locator('[data-customers-enabled]')).toBeAttached();
    await expect(row.locator('[data-to-match]')).toHaveCount(0);
    await row.scrollIntoViewIfNeeded();
    await shot(page, '11-setting-off', look);
    await row.locator('[data-customers-enabled]').click();
    await expect(row.locator('[data-to-match]')).toBeVisible();
    expect(mock.writes).toEqual([{ line: 'PATCH settings', body: { 'customers.enabled': 'true' } }]);
    await whole(page, row);
    await shot(page, '11b-setting-on', look);
    await row.locator('[data-to-match]').click();
    await expect(page.locator('customer-match-view')).toBeVisible();
  });
}
